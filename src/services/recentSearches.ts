import * as SecureStore from 'expo-secure-store';

const storageKey = 'mint-stories.recent-searches';
let pendingWrite = Promise.resolve();

// Read a bounded device-local list and tolerate an unavailable or malformed store.
export async function readRecentSearches(): Promise<string[]> {
  await pendingWrite;
  try {
    const raw = await SecureStore.getItemAsync(storageKey);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const terms: string[] = [];
    for (const value of data) {
      if (typeof value === 'string' && value.trim() && value.length <= 100) terms.push(value);
      if (terms.length === 8) break;
    }
    return terms;
  } catch {
    return [];
  }
}

// Serialize writes so a slow update cannot restore cleared searches.
export function saveRecentSearches(terms: string[]) {
  // Keep search usable if the device temporarily refuses a write.
  async function writeTerms() {
    try {
      if (terms.length) await SecureStore.setItemAsync(storageKey, JSON.stringify(terms));
      else await SecureStore.deleteItemAsync(storageKey);
    } catch {
      console.warn('Could not update recent searches.');
    }
  }

  pendingWrite = pendingWrite.then(writeTerms);
  return pendingWrite;
}
