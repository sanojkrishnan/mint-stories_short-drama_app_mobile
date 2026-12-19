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
const options = { baseURL, timeout: 15000 };
const authentication = axios.create(options);
export const apiClient = axios.create(options);

export type ApiResponse<T> = { success: true; data: T };
type TokenResponse = Omit<Tokens, 'expiresAt'> & { expiresIn: number };
type RetryRequest = InternalAxiosRequestConfig & { retried?: boolean };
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
  const path = refreshToken ? '/auth/refresh' : '/auth/guest';
  const response = await authentication.post<ApiResponse<TokenResponse>>(
    path, refreshToken ? { refreshToken } : { installationId: await installationId() },
  );
  return storeSession(response.data.data);
}

// Store only the issued token pair, never credentials or verification codes.
export function storeSession(session: TokenResponse) {
  return saveTokens({
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: Date.now() + session.expiresIn * 1000,
  });
}

// Revoke the active refresh token and reset cached screens to a guest session.
export async function signOut() {
  await pendingRefresh?.catch(() => undefined);
  const current = await readTokens();
  try {
    if (current) await authentication.post('/auth/logout', { refreshToken: current.refreshToken });
  } finally {
    await clearTokens();
    sessionExpired?.();
  }
}

// Clear the session only after the server accepts the confirmed deletion.
export async function deleteAccount(currentPassword: string) {
  await pendingRefresh?.catch(() => undefined);
  await apiClient.delete('/me', { data: { currentPassword, confirm: true, installationId: await installationId() } });
  await pendingRefresh?.catch(() => undefined);
  await clearAccountStorage();
  sessionExpired?.();
}

// Preserve the guest session when verifying a signup or Google challenge.
export async function passwordSession(action: 'login' | 'reset' | 'change' | 'verify', body: object) {
  if (!__DEV__ && !baseURL?.startsWith('https://')) throw new Error('Password sign-in requires a secure connection.');
  await pendingRefresh?.catch(() => undefined);
  const client = action === 'change' || action === 'verify' ? apiClient : authentication;
  const result = await client.post<ApiResponse<TokenResponse>>(action === 'verify' ? '/auth/otp/verify' : '/auth/password/' + action, body);
  await storeSession(result.data.data);
}

/** Reuse a newer pair when an earlier request reports a late 401. */
async function rotateTokens(rejectedToken: string) {
  const current = await readTokens();
  if (!current) throw new Error('Session unavailable.');
  if (current.accessToken !== rejectedToken) return current;
  try {
    return await requestSession(current.refreshToken);
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
    const latest = await readTokens();
    if (latest && latest.accessToken !== rejectedToken) return latest;
    await clearTokens();
    sessionExpired?.();
    throw error;
  }
}

/** Share one refresh because the backend consumes each refresh token once. */
export function refreshSession(accessToken: string) {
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

/** Attach the latest secure credentials to catalogue requests. */
async function authorize(config: InternalAxiosRequestConfig) {
  checkDestination(config);
  const tokens = await readTokens();
  if (tokens) config.headers.set('Authorization', 'Bearer ' + tokens.accessToken);
  return config;
}

/** Retry an authenticated request at most once after refreshing. */
async function retryUnauthorized(error: unknown) {
  if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
  const config = error.config as RetryRequest | undefined;
  const header = config?.headers.get('Authorization');
  if (!config || config.retried || typeof header !== 'string') throw error;
  config.retried = true;
  await refreshSession(header.slice('Bearer '.length));
  return apiClient.request(config);
}

authentication.interceptors.request.use(checkDestination);
apiClient.interceptors.request.use(authorize);
apiClient.interceptors.response.use(undefined, retryUnauthorized);
