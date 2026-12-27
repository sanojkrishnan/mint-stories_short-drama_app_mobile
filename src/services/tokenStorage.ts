import { uuid } from 'expo';
import * as SecureStore from 'expo-secure-store';

// Keep this random offer marker independent of sign-in credentials and hardware identifiers.
export async function installationId() {
  const key = 'mint-stories.offer-installation';
  const saved = await SecureStore.getItemAsync(key);
  if (saved) return saved;
  const value = uuid.v4();
  await SecureStore.setItemAsync(key, value, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return value;
}

const sessionKey = 'mint-stories.session';

export type Tokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

/** Check the stored pair before using either credential. */
function validTokens(value: unknown): value is Tokens {
  if (!value || typeof value !== 'object') return false;
  const tokens = value as Partial<Tokens>;
  return typeof tokens.accessToken === 'string' && !!tokens.accessToken
    && typeof tokens.refreshToken === 'string' && !!tokens.refreshToken
    && Number.isFinite(tokens.expiresAt);
}

let activeTokens: Tokens | null = null;
let pendingWrite = Promise.resolve();
let revision = 0;

// Order keychain changes even when a previous native operation failed.
function enqueueWrite(change: () => Promise<void>) {
  const result = pendingWrite.then(change);
  pendingWrite = result.catch(() => undefined);
  return result;
}

// Only the refresh credential survives process termination, including legacy upgrades.
export async function readRefreshToken(): Promise<string | null> {
  await pendingWrite;
  const raw = await SecureStore.getItemAsync(sessionKey);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed?.refreshToken === 'string' && parsed.refreshToken ? parsed.refreshToken : null;
  } catch {
    return null;
  }
}

// Keep short-lived access tokens exclusively in process memory.
export async function readTokens() {
  await pendingWrite;
  return activeTokens;
}

// Publish a new session only after the device keychain accepts the refresh credential.
export async function saveTokens(tokens: Tokens) {
  if (!validTokens(tokens)) throw new Error('Invalid session response.');
  const version = ++revision;
  await enqueueWrite(async () => {
    await SecureStore.setItemAsync(sessionKey, JSON.stringify({ refreshToken: tokens.refreshToken }), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    if (version === revision) activeTokens = tokens;
  });
  if (version !== revision) throw new Error('Session changed.');
  return tokens;
}

/** Remove credentials rejected by the authentication service. */
export async function clearTokens() {
  revision++;
  activeTokens = null;
  await enqueueWrite(() => SecureStore.deleteItemAsync(sessionKey));
}
