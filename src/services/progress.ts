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

// Submit the single measured sample without interrupting playback on failure.
export async function reportView(playbackId: string, sample: ViewSample) {
  try {
    await apiClient.post('/analytics/view', { playbackId, ...sample });
  } catch {
    console.warn('Could not report playback.');
  }
}
