import { useErrorAlert } from '../loading/useErrorAlert';
﻿import { useEffect, useRef, useState } from 'react';

type Batch<T> = { items: T[]; hasMore: boolean };
type Loader<T> = (page: number, signal: AbortSignal) => Promise<Batch<T>>;

// Load pages sequentially and keep the previous results visible during retries.
export function usePagedList<T extends { _id: string }>(load: Loader<T>, seed?: Batch<T>, offerReload = true, onFailure?: () => void) {
  // Avoid requesting past the final page when every item is already visible.
  const [items, setItems] = useState(seed?.items ?? []);
  const [phase, setPhase] = useState<'idle' | 'loading' | 'failed'>(seed ? 'idle' : 'loading');
  useErrorAlert(phase === 'failed' && 'Could not load the list. Check your connection and try again.', offerReload ? fetchMore : undefined);
  const next = useRef(seed ? (seed.hasMore ? 2 : 0) : 1);
  const pending = useRef<AbortController | null>(null);

  // Skip pages that contain only unavailable or already displayed records.
  async function fetchMore() {
    if (pending.current || !next.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setPhase('loading');
    const unique = new Map<string, T>();
    for (const item of items) unique.set(item._id, item);
    try {
      while (next.current && unique.size === items.length) {
        const page = next.current;
        const result = await load(page, controller.signal);
        if (controller.signal.aborted) return;
        for (const item of result.items) unique.set(item._id, item);
        next.current = result.hasMore ? page + 1 : 0;
      }
      setItems([...unique.values()]);
      setPhase('idle');
    } catch {
      if (controller.signal.aborted) return;
      if (onFailure) onFailure();
      else setPhase('failed');
    } finally {
      if (pending.current === controller) pending.current = null;
    }
  }

  // Load an unseeded list on mount and stop work when the keyed list changes.
  useEffect(() => {
    if (!seed) void fetchMore();
    // Release outstanding page requests.
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, []);

  // Wait for explicit retry after a failed request.
  function loadMore() {
    if (phase === 'idle') void fetchMore();
  }

  return { items, phase, loadMore, retry: fetchMore, hasMore: !!next.current };
}
