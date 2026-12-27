import Constants from 'expo-constants';
import axios, { type InternalAxiosRequestConfig } from 'axios';
import { clearAccountStorage } from './accountStorage';
import { installationId, clearTokens, readTokens, saveTokens, type Tokens } from './tokenStorage';

// Follow the local Metro host on Wi-Fi changes while keeping the API port.
function developmentAddress(configured?: string) {
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  const privateAddress = /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/;
  if (!host || !configured?.startsWith('http://') || !privateAddress.test(host) ||
      !/^\d+\.\d+\.\d+\.\d+$/.test(host)) return configured;
  const api = new URL(configured);
  if (!privateAddress.test(api.hostname)) return configured;
  api.hostname = host;
  return api.href;
}

const configuredAddress = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, '');
export const baseURL = __DEV__ ? developmentAddress(configuredAddress) : configuredAddress;
const options = { baseURL, timeout: 15000, withCredentials: false, allowAbsoluteUrls: false };
const authentication = axios.create(options);
export const apiClient = axios.create(options);

export type ApiResponse<T> = { success: true; data: T };
type TokenResponse = Omit<Tokens, 'expiresAt'> & { expiresIn: number };
type RetryRequest = InternalAxiosRequestConfig & { retried?: boolean; generation?: number };
let generation = 0;
let signingOut = false;
let pendingRefresh: Promise<Tokens> | undefined;
let sessionExpired: (() => void) | undefined;

/** Connect failed refreshes to the root session boundary. */
export function onSessionExpired(listener: () => void) {
  sessionExpired = listener;
  // Detach only the listener registered by this mount.
  return () => {
    if (sessionExpired === listener) sessionExpired = undefined;
  };
}

/** Exchange credentials outside the interceptor to prevent recursive retries. */
export async function requestSession(refreshToken?: string) {
  if (!baseURL) throw new Error('Set EXPO_PUBLIC_API_BASE_URL in mobile/.env.');
  const expected = generation;
  const path = refreshToken ? '/auth/refresh' : '/auth/guest';
  const response = await authentication.post<ApiResponse<TokenResponse>>(
    path, refreshToken ? { refreshToken } : { installationId: await installationId() },
  );
  if (expected !== generation) throw new Error('Session changed.');
  return storeSession(response.data.data, !!refreshToken);
}

// Store only the issued token pair, never credentials or verification codes.
export function storeSession(session: TokenResponse, rotation = false) {
  if (!rotation) generation++;
  return saveTokens({
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: Date.now() + session.expiresIn * 1000,
  });
}

// Revoke the active refresh token and reset cached screens to a guest session.
export async function signOut() {
  if (signingOut) return;
  signingOut = true;
  try {
    await pendingRefresh?.catch(() => undefined);
    generation++;
    const current = await readTokens();
    await Promise.all([
      clearTokens(),
      current && authentication.post('/auth/logout', { refreshToken: current.refreshToken }),
    ]);
  } finally {
    signingOut = false;
    sessionExpired?.();
  }
}

// Clear the session only after the server accepts the confirmed deletion.
export async function deleteAccount(currentPassword: string) {
  await pendingRefresh?.catch(() => undefined);
  await apiClient.delete('/me', { data: { currentPassword, confirm: true, installationId: await installationId() } });
  await pendingRefresh?.catch(() => undefined);
  generation++;
  await clearAccountStorage();
  sessionExpired?.();
}

// Preserve the guest session when verifying a signup or Google challenge.
export async function passwordSession(action: 'login' | 'reset' | 'change' | 'verify', body: object) {
  if (!__DEV__ && !baseURL?.startsWith('https://')) throw new Error('Password sign-in requires a secure connection.');
  await pendingRefresh?.catch(() => undefined);
  const result = await apiClient.post<ApiResponse<TokenResponse>>(action === 'verify' ? '/auth/otp/verify' : '/auth/password/' + action, body);
  await storeSession(result.data.data);
}

/** Reuse a newer pair when an earlier request reports a late 401. */
async function rotateTokens(rejectedToken: string) {
  const expected = generation;
  const current = await readTokens();
  if (expected !== generation || !current) throw new Error('Session unavailable.');
  if (current.accessToken !== rejectedToken) return current;
  try {
    return await requestSession(current.refreshToken);
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
    const latest = await readTokens();
    if (generation !== expected) throw error;
    if (latest && latest.accessToken !== rejectedToken) return latest;
    generation++;
    await clearTokens();
    sessionExpired?.();
    throw error;
  }
}

/** Share one refresh because the backend consumes each refresh token once. */
export function refreshSession(accessToken: string) {
  if (signingOut) throw new axios.CanceledError();
  if (!pendingRefresh) {
    pendingRefresh = rotateTokens(accessToken).finally(
      // Permit a future refresh after success or failure.
      () => { pendingRefresh = undefined; },
    );
  }
  return pendingRefresh;
}

// Only send credentials to relative endpoints on the configured API.
function checkDestination(config: InternalAxiosRequestConfig) {
  if (!baseURL || config.baseURL !== baseURL || !config.url?.startsWith('/') ||
      config.url.startsWith('//') || config.url.includes('\\')) {
    throw new Error('Invalid API destination.');
  }
  const address = new URL(baseURL);
  if ((address.protocol !== 'https:' && !(__DEV__ && address.protocol === 'http:')) ||
      address.username || address.password || address.search || address.hash) {
    throw new Error('Check the secure API address.');
  }
  return config;
}

// Public catalogue and sign-in endpoints require neither stored tokens nor a refresh.
function publicRequest(config: InternalAxiosRequestConfig) {
  const path = config.url?.split('?')[0] ?? '';
  if (config.method === 'get') return /^\/(?:home(?:\/trending)?|categories|search|dramas(?:\/[a-f0-9]{24}(?:\/episodes)?)?)$/i.test(path);
  return config.method === 'post' && ['/auth/otp/request', '/auth/otp/confirm', '/auth/password/request', '/auth/google'].includes(path);
}

// Bind protected requests and their retries to one viewer.
async function authorize(config: InternalAxiosRequestConfig) {
  checkDestination(config);
  config.headers.delete('Authorization');
  if (publicRequest(config)) return config;
  if (signingOut) throw new axios.CanceledError();
  const request = config as RetryRequest;
  request.generation ??= generation;
  if (request.generation !== generation || config.signal?.aborted) throw new axios.CanceledError();
  let tokens = await readTokens();
  if (!tokens || request.generation !== generation || config.signal?.aborted) throw new axios.CanceledError();
  if (!request.retried && tokens.expiresAt <= Date.now() + 5000) {
    tokens = await refreshSession(tokens.accessToken);
  }
  if (request.generation !== generation || config.signal?.aborted) throw new axios.CanceledError();
  config.headers.set('Authorization', 'Bearer ' + tokens.accessToken);
  return config;
}

/** Retry an authenticated request at most once after refreshing. */
async function retryUnauthorized(error: unknown) {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
  const config = error.config as RetryRequest | undefined;
  const header = config?.headers.get('Authorization');
  if (!config || config.retried || typeof header !== 'string') throw error;
  if (error.response.data?.code !== 'UNAUTHORIZED' || config.signal?.aborted || config.generation !== generation) throw error;
  config.retried = true;
  await refreshSession(header.slice('Bearer '.length));
  return apiClient.request(config);
}

authentication.interceptors.request.use(checkDestination);
apiClient.interceptors.request.use(authorize);
// Prevent a completed read from repopulating state after a viewer switch.
apiClient.interceptors.response.use(response => {
  const owner = (response.config as RetryRequest).generation;
  if (owner !== undefined && owner !== generation) throw new axios.CanceledError();
  return response;
}, retryUnauthorized);
