import axios from 'axios';
import { requestSession } from './apiClient';
import { clearTokens, readTokens, type Tokens } from './tokenStorage';

let launching: Promise<Tokens> | undefined;

/** Rotate a saved session on every launch, falling back to a fresh guest. */
async function restoreSession() {
  const stored = await readTokens();
  if (stored) {
    try {
      return await requestSession(stored.refreshToken);
    } catch (error) {
      if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
      await clearTokens();
    }
  }
  return requestSession();
}

/** Share startup across repeated mounts so a token is consumed only once. */
export function launchSession() {
  if (!launching) {
    launching = restoreSession().finally(
      // Release the completed operation so the user can retry.
      () => { launching = undefined; },
    );
  }
  return launching;
}
