import { apiClient, type ApiResponse } from './apiClient';

export type Playback = {
  url: string;
  allowBanner: boolean;
  vipUntil?: string | null;
  vipStartedAt?: string | null;
  expiresAt: string;
  playbackId?: string;
  quality: string;
  preferred: string;
  qualities: string[];
};

// Save only the requested rendition. The server resolves both owner and series.
export async function setSeriesQuality(episodeId: string, quality: string) {
  await apiClient.put('/episodes/' + episodeId + '/quality', { quality });
}

// Renew the signed master playlist without opening another analytics session.
export async function getPlayback(episodeId: string, signal: AbortSignal, playbackId?: string) {
  const response = await apiClient.get<ApiResponse<Playback>>('/episodes/' + episodeId + '/play', {
    signal,
    headers: playbackId ? { 'X-Playback-Id': playbackId } : undefined,
  });
  return response.data.data;
}
