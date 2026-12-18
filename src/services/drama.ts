import { apiClient, type ApiResponse } from './apiClient';
import type { Drama } from './home';
import { waitForHistory, waitForViews } from './progress';

type PublishedDrama = Drama & { tags: string[]; status: 'published' };
export type Episode = { _id: string; title?: string; thumbnailUrl?: string; episodeNumber: number; isFree: boolean };
type Favorite = { dramaId: string };
type HistoryEntry = { dramaId: string; lastEpisodeNumber?: number; positionSeconds?: number };
type Page<T> = { items: T[]; pages: number; total: number; lastNumber?: number };

/** Unwrap the backend's success envelope for one read. */
async function readData<T>(path: string, signal: AbortSignal) {
  const response = await apiClient.get<ApiResponse<T>>(path, { signal });
  return response.data.data;
}

// Refresh eligibility after the final progress sample without requesting playback.
export async function getEpisodeAccess(dramaId: string, signal: AbortSignal) {
  await waitForViews();
  return readData<number[]>('/rewards/series/' + encodeURIComponent(dramaId) + '/access', signal);
}

// Request one ordered page of ready episodes.
export async function getEpisodePage(dramaId: string, page: number, signal: AbortSignal) {
  const path = '/dramas/' + encodeURIComponent(dramaId) + '/episodes?page=' + page;
  const result = await readData<Page<Episode>>(path, signal);
  return { ...result, hasMore: page < result.pages };
}

// Load a bounded block for direct jumps without downloading earlier episodes.
export async function getEpisodeWindow(dramaId: string, first: number, signal: AbortSignal) {
  const path = '/dramas/' + encodeURIComponent(dramaId) + '/episodes?limit=20&fromNumber=' + first;
  const result = await readData<Page<Episode>>(path, signal);
  return result.items;
}

/** Resolve progress against actual episode numbers, including gaps in the list. */
export async function getDramaDetail(dramaId: string, signal: AbortSignal) {
  await waitForHistory();
  const path = '/dramas/' + encodeURIComponent(dramaId);
  const [drama, firstPage, favorites, recent, eligible, profile] = await Promise.all([
    readData<PublishedDrama>(path, signal),
    getEpisodePage(dramaId, 1, signal),
    readData<Page<Favorite>>('/me/favorites?dramaId=' + dramaId, signal),
    readData<Page<HistoryEntry>>('/me/history?dramaId=' + dramaId, signal),
    getEpisodeAccess(dramaId, signal),
    readData<{ type: 'guest' | 'registered' }>('/me', signal),
  ]);
  const history = recent.items[0];
  const number = history?.lastEpisodeNumber;
  const episodes = firstPage.items;
  // Look up distant progress directly and ignore episodes that are no longer ready.
  const candidates = number && number > (episodes.at(-1)?.episodeNumber ?? 0)
    ? await getEpisodeWindow(dramaId, number, signal) : episodes;
  // Require an exact match in case the saved episode was hidden.
  const current = candidates.find(episode => episode.episodeNumber === number && eligible.includes(episode.episodeNumber));
  const declared = drama.totalEpisodes;
  const status = !declared ? 'Published' : firstPage.total >= declared ? 'Completed' : 'Ongoing';
  return {
    drama, episodes, eligible, current, status, hasMore: firstPage.hasMore,
    lastReady: firstPage.lastNumber ?? episodes.at(-1)?.episodeNumber ?? 0,
    total: Math.max(declared ?? 0, firstPage.lastNumber ?? firstPage.total),
    positionSeconds: current ? history?.positionSeconds ?? 0 : 0,
    favorite: favorites.items.length > 0,
    guest: profile.type === 'guest',
  };
}

export type DramaDetail = Awaited<ReturnType<typeof getDramaDetail>>;

/** Reflect the server's confirmed favorite state after an add or removal. */
export async function setFavorite(dramaId: string, selected: boolean) {
  const path = '/favorites/' + encodeURIComponent(dramaId);
  if (selected) {
    const response = await apiClient.post<ApiResponse<{ favorite: Favorite }>>(path);
    return response.data.data.favorite.dramaId === dramaId;
  }
  const response = await apiClient.delete<ApiResponse<{ favorite: false; removed: boolean }>>(path);
  return response.data.data.favorite;
}
