import axios, { type InternalAxiosRequestConfig } from 'axios';
import { clearTokens, readTokens, saveTokens, type Tokens } from './tokenStorage';

export const baseURL = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, '');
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
  if (!baseURL) throw new Error('Set EXPO_PUBLIC_API_BASE_URL in mobile/.env.local.');
  const path = refreshToken ? '/auth/refresh' : '/auth/guest';
  const response = await authentication.post<ApiResponse<TokenResponse>>(
    path, refreshToken ? { refreshToken } : {},
  );
  const session = response.data.data;
  return saveTokens({
    accessToken: session.accessToken,
    refreshToken: session.refreshToken,
    expiresAt: Date.now() + session.expiresIn * 1000,
  });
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

/** Attach the latest secure credentials to catalogue requests. */
async function authorize(config: InternalAxiosRequestConfig) {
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

apiClient.interceptors.request.use(authorize);
apiClient.interceptors.response.use(undefined, retryUnauthorized);
