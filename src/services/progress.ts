import { apiClient } from './apiClient';
import type { ViewSample } from '../player/watchProgress';

let pendingHistory = Promise.resolve();

// Finish earlier writes before a newer episode or a refreshed history read can overtake them.
export function waitForHistory() {
  return pendingHistory;
}

// Preserve the ordering of automatic checkpoints and final exit writes.
export function saveHistory(dramaId: string, lastEpisodeNumber: number, positionSeconds: number) {
  // Submit one checkpoint without blocking playback on a network failure.
  async function writeCheckpoint() {
    try {
      await apiClient.put('/history', { dramaId, lastEpisodeNumber, positionSeconds });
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
