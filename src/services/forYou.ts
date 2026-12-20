import { apiClient, type ApiResponse } from './apiClient';
import type { Drama } from './home';
import type { Episode } from './drama';

export type Opener = Drama & { firstEpisode: Episode };
type Page = { items: Opener[]; nextCursor: string | null };

// Fetch public episode metadata only. The active page requests its own playback URL.
export async function getOpeners(before: string | null, signal: AbortSignal) {
  const response = await apiClient.get<ApiResponse<Page>>('/for-you/feed', {
    params: before ? { before } : {}, signal,
  });
  return response.data.data;
}
