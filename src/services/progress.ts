import { apiClient, type ApiResponse } from './apiClient';
import type { ViewSample } from '../player/watchProgress';

export type HistoryCheckpoint = {
  _id: string;
  userId: string;
  dramaId: string;
  lastEpisodeNumber: number;
  thumbnailUrl?: string;
  positionSeconds: number;
  updatedAt: string;
};

const listeners = new Set<(checkpoint: HistoryCheckpoint) => void>();
let pendingHistory = Promise.resolve();

// Publish confirmed saves without reloading Home when the player closes.
export function onHistorySaved(listener: (checkpoint: HistoryCheckpoint) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

// Read just the most recent episode when the viewer session starts.
export async function latestCheckpoint(signal: AbortSignal) {
  await waitForHistory();
  const response = await apiClient.get<ApiResponse<{ items: HistoryCheckpoint[] }>>('/me/history', {
    params: { limit: 1, includeThumbnail: true }, signal,
  });
  return response.data.data.items[0];
}

// Finish earlier writes before a newer episode or a refreshed history read can overtake them.
export function waitForHistory() {
  return pendingHistory;
}

// Preserve the ordering of automatic checkpoints and final exit writes.
export function saveHistory(dramaId: string, lastEpisodeNumber: number, positionSeconds: number, thumbnailUrl?: string) {
  // Submit one checkpoint without blocking playback on a network failure.
  async function writeCheckpoint() {
    try {
      const response = await apiClient.put<ApiResponse<HistoryCheckpoint>>('/history', {
        dramaId, lastEpisodeNumber, positionSeconds,
      });
      for (const listener of listeners) listener({ ...response.data.data, thumbnailUrl });
    } catch {
      console.warn('Could not save playback progress.');
    }
  }

  pendingHistory = pendingHistory.then(writeCheckpoint);
}

const reports = new Set<Promise<unknown>>();

// Let the catalogue read the confirmed count after returning from playback.
export function waitForViews() {
  return Promise.allSettled([...reports]);
}

// Submit cumulative measurements without blocking the decoder.
export async function reportView(playbackId: string, sample: ViewSample, ranges?: number[][]) {
  const request = apiClient.post('/analytics/view', { playbackId, ...sample, ranges });
  reports.add(request);
  try {
    const result = await request;
    return result.data?.data?.completed === true;
  } catch {
    console.warn('Could not report playback.');
    return false;
  } finally {
    reports.delete(request);
  }
}
