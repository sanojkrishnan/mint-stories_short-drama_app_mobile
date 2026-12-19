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

/** Read a session without treating device storage failures as a logout. */
export async function readTokens(): Promise<Tokens | null> {
  const raw = await SecureStore.getItemAsync(sessionKey);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return validTokens(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Store both credentials together so rotation replaces the whole pair. */
export async function saveTokens(tokens: Tokens) {
  if (!validTokens(tokens)) throw new Error('Invalid session response.');
  await SecureStore.setItemAsync(sessionKey, JSON.stringify(tokens), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  return tokens;
}

/** Remove credentials rejected by the authentication service. */
export async function clearTokens() {
  await SecureStore.deleteItemAsync(sessionKey);
}
