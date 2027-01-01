import { showErrorAlert } from '../loading/useErrorAlert';
import { useEffect, useRef, useState } from 'react';
import { seriesHandoff } from './playerRoute';
import { usePlayerControls } from './PlayerControls';
import { useNavigation } from '@react-navigation/native';
import type { PlayerProps } from '../navigation/HomeStack';
import { apiClient, type ApiResponse } from '../services/apiClient';
import { getEpisodeAccess, getEpisodePage } from '../services/drama';
import type { Drama } from '../services/home';

// Prepare catalogue data only. Authorization happens after the new player mounts.
async function prepareSeries(dramaId: string, signal: AbortSignal) {
  const result = await apiClient.get<ApiResponse<Drama | null>>('/dramas/' + dramaId + '/next', { signal });
  const drama = result.data.data;
  if (!drama) return null;
  const series = await prepareEpisodes(drama, signal, true);
  if (!series) throw new Error('Episode one unavailable');
  return series;
}

// Retry temporary catalogue failures once and distinguish them from an empty catalogue.
async function loadContinuation(dramaId: string, signal: AbortSignal) {
  try {
    return await prepareSeries(dramaId, signal);
  } catch {
    if (signal.aborted) return undefined;
    try {
      return await prepareSeries(dramaId, signal);
    } catch {
      return undefined;
    }
  }
}

// Load the regular episode picker without consuming a playback grant.
export async function prepareEpisodes(drama: Drama, signal: AbortSignal, continued = false) {
  const [page, { eligible, requiresUnlock }] = await Promise.all([
    getEpisodePage(drama._id, 1, signal),
    getEpisodeAccess(drama._id, signal),
  ]);
  if (page.items[0]?.episodeNumber !== 1 || !eligible.includes(1)) return null;
  return { dramaId: drama._id, episodes: page.items, total: page.lastNumber ?? page.total,
    seriesTitle: drama.title, featuredCoverUrl: drama.featuredCoverUrl, coverUrl: drama.coverUrl, synopsis: drama.synopsis,
    eligible, requiresUnlock, episodeNumber: 1, positionSeconds: 0, continued };
}

export type SeriesTarget = { title: string; coverUrl?: string; automatic: boolean; start: () => void };

// Discard late continuations if the viewer replays, changes episode or leaves.
export function useNextSeries(dramaId: string, final: boolean, publish?: (target?: SeriesTarget) => void) {
  const { timer } = usePlayerControls();
  const navigation = useNavigation<PlayerProps['navigation']>();
  const [message, setMessage] = useState('');
  const active = useRef(0);
  const prepared = useRef<Promise<SeriesTarget | null | undefined> | null>(null);

  // Prefetch one recommendation while the last episode plays.
  useEffect(() => {
    if (!final) return;
    const controller = new AbortController();
    prepared.current = loadContinuation(dramaId, controller.signal).then(next => {
      if (controller.signal.aborted) return undefined;
      if (!next) return next;
      const start = seriesHandoff(navigation, next, controller.signal, timer.advance);
      const target = { title: next.seriesTitle, coverUrl: next.coverUrl, start, automatic: false };
      publish?.(target);
      return target;
    });
    return () => {
      publish?.(undefined);
      active.current++;
      controller.abort();
    };
  }, [final, dramaId, publish, navigation, timer]);

  // Keep the replay control available when the category has been exhausted.
  async function continueSeries() {
    const attempt = ++active.current;
    setMessage('Finding the next series...');
    const next = await prepared.current;
    if (attempt !== active.current || !navigation.isFocused()) return;
    if (next) {
      setMessage('');
      publish?.({ ...next, automatic: true });
    } else {
      timer.stop();
      if (next === undefined) showErrorAlert('Could not load the next series. Check your connection and replay to retry.');
      setMessage(next === undefined ? '' : 'No other series is available. Tap play to watch again.');
    }
  }

  // An explicit replay always takes precedence over automatic navigation.
  function cancel() {
    active.current++;
    setMessage('');
  }

  return { continueSeries, message, cancel };
}
