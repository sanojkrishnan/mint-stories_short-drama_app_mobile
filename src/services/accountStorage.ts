import * as SecureStore from 'expo-secure-store';
import { saveRecentSearches } from './recentSearches';
import { clearTokens } from './tokenStorage';

export const dismissedResume = 'mint-stories.dismissed-resume';
export const deviceKey = 'mint-stories.release-device';
export const lastRead = 'mint-stories.last-release';

// Keep the installation ID across account changes to enforce preview eligibility.
export async function clearAccountStorage() {
  const results = await Promise.allSettled([
    clearTokens(), saveRecentSearches([]), SecureStore.deleteItemAsync(dismissedResume),
    SecureStore.deleteItemAsync(deviceKey), SecureStore.deleteItemAsync(lastRead),
  ]);
  if (results.some(result => result.status === 'rejected')) {
    console.warn('Some account data could not be cleared locally.');
  }
}
