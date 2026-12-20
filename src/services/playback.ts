import axios from 'axios';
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
async function requestPlayback(episodeId: string, signal: AbortSignal, playbackId?: string) {
  const response = await apiClient.get<ApiResponse<Playback>>('/episodes/' + episodeId + '/play', {
    signal,
    headers: playbackId ? { 'X-Playback-Id': playbackId } : undefined,
  });
  return response.data.data;
}

// Only an automatic transition to an eligible locked episode can debit the wallet.
export async function getPlayback(episodeId: string, signal: AbortSignal, playbackId?: string, automatic = false) {
  try {
    return await requestPlayback(episodeId, signal, playbackId);
  } catch (error) {
    if (signal.aborted || !automatic || playbackId || !axios.isAxiosError(error) ||
        error.response?.data?.code !== 'UNLOCK_REQUIRED') throw error;
    await apiClient.post('/rewards/unlock', { episodeId }, { signal });
    return requestPlayback(episodeId, signal);
  }
}
