import { useEffect, useRef, useState } from 'react';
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
  return drama ? prepareEpisodes(drama, signal, true) : null;
}

// Load the regular episode picker without consuming a playback grant.
export async function prepareEpisodes(drama: Drama, signal: AbortSignal, continued = false) {
  const [page, eligible] = await Promise.all([
    getEpisodePage(drama._id, 1, signal),
    getEpisodeAccess(drama._id, signal),
  ]);
  if (page.items[0]?.episodeNumber !== 1 || !eligible.includes(1)) return null;
  return { dramaId: drama._id, episodes: page.items, total: page.lastNumber ?? page.total,
    seriesTitle: drama.title, coverUrl: drama.coverUrl, synopsis: drama.synopsis,
    eligible, episodeNumber: 1, positionSeconds: 0, continued };
}

// Discard late continuations if the viewer replays, changes episode or leaves.
export function useNextSeries(dramaId: string, final: boolean) {
  const { timer } = usePlayerControls();
  const navigation = useNavigation<PlayerProps['navigation']>();
  const [message, setMessage] = useState('');
  const active = useRef(0);
  const prepared = useRef<ReturnType<typeof prepareSeries> | null>(null);

  // Prefetch one recommendation while the last episode plays.
  useEffect(() => {
    if (!final) return;
    const controller = new AbortController();
    prepared.current = prepareSeries(dramaId, controller.signal).catch(() => null);
    return () => {
      active.current++;
      controller.abort();
    };
  }, [final, dramaId]);

  // Keep the replay control available when the category has been exhausted.
  async function continueSeries() {
    const attempt = ++active.current;
    setMessage('Finding the next series...');
    const next = await prepared.current;
    if (attempt !== active.current || !navigation.isFocused()) return;
    if (next) navigation.replace('Player', next);
    else {
      timer.stop();
      setMessage('Series complete. Tap play to watch again.');
    }
  }

  // An explicit replay always takes precedence over automatic navigation.
  function cancel() {
    active.current++;
    setMessage('');
  }

  return { continueSeries, message, cancel };
}
