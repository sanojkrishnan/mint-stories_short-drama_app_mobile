import { useErrorAlert } from '../loading/useErrorAlert';
﻿import { useEffect, useState } from 'react';
import { getEpisodeWindow, type Episode } from '../services/drama';

export const windowSize = 20;

// Align direct jumps with the same blocks used by the episode picker.
export function firstInWindow(number: number) {
  return Math.floor((number - 1) / windowSize) * windowSize + 1;
}

// Keep the active episode independent from the page being browsed in the sheet.
export function useEpisodeWindow(dramaId: string, number: number, initial: Episode[], total = 0) {
  const first = firstInWindow(number);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState<number>();
  useErrorAlert(failed === first && 'Could not load episodes. Please try again.');
  // Seed known blocks from the contiguous prefix of ready catalogue results.
  const [blocks, setBlocks] = useState(() => {
    const cache = new Map<number, Episode[]>();
    const last = initial.at(-1)?.episodeNumber ?? 0;
    // A short first page already contains every ready episode in its first block.
    if (initial.length < windowSize) {
      // Retain only entries belonging to the first block.
      cache.set(1, initial.filter(episode => episode.episodeNumber <= windowSize));
    }
    for (const episode of initial) {
      const start = firstInWindow(episode.episodeNumber);
      if ((start === 1 && initial.length < windowSize) || start + windowSize - 1 > last) continue;
      const entries = cache.get(start) ?? [];
      entries.push(episode);
      cache.set(start, entries);
    }
    return cache;
  });
  const entries = blocks.get(first);

  // Fetch a missing window and discard results when selection changes.
  useEffect(() => {
    if (entries) return;
    const controller = new AbortController();
    setFailed(undefined);
    // Preserve empty windows so unavailable episodes are distinguishable from loading.
    async function load() {
      try {
        const items = await getEpisodeWindow(dramaId, first, controller.signal);
        if (controller.signal.aborted) return;
        // Store the window for subsequent swipes.
        setBlocks(previous => new Map(previous).set(first, items));
      } catch {
        if (!controller.signal.aborted) setFailed(first);
      }
    }
    void load();
    // Cancel work for the previous selection.
    return () => controller.abort();
  }, [dramaId, first, entries, attempt]);

  // Warm the neighboring catalogue block without requesting playback URLs.
  const neighbor = number === first && first > 1 ? first - windowSize
    : number === first + windowSize - 1 && number < total ? first + windowSize : 0;
  const cached = blocks.has(neighbor);
  useEffect(() => {
    if (!total || !neighbor || cached) return;
    const controller = new AbortController();
    getEpisodeWindow(dramaId, neighbor, controller.signal).then(items => {
      if (!controller.signal.aborted) setBlocks(previous => new Map(previous).set(neighbor, items));
    }).catch(() => {
      // The active page retries normally if this speculative read fails.
    });
    return () => controller.abort();
  }, [total, neighbor, cached, dramaId]);

  // Retry only the failed window.
  function retry() {
    setAttempt(attempt + 1);
  }

  const available = new Map<number, Episode>();
  for (const episode of entries ?? initial) available.set(episode.episodeNumber, episode);
  for (const episode of blocks.get(neighbor) ?? []) available.set(episode.episodeNumber, episode);
  return { first, blocks, available, loading: !entries, failed: failed === first, retry };
}
