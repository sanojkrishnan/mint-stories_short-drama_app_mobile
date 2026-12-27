import { showErrorAlert } from '../loading/useErrorAlert';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { HomeProps, LibraryProps, PlayerProps } from '../navigation/HomeStack';
import { getPlaybackStart } from '../services/drama';
import type { Story } from '../services/home';

// Resolve the last saved position before mounting a single player route.
export function useOpenSeries(navigation: HomeProps['navigation'] | LibraryProps['navigation']) {
  const opener = useSeriesOpener(params => {
    if (navigation.isFocused()) navigation.navigate('Player', params);
  });
  useEffect(() => navigation.addListener('blur', opener.cancel), [navigation, opener.cancel]);
  return opener;
}

// Share the same access checks and saved position with the global resume thumbnail.
export function useSeriesOpener(play: (params: PlayerProps['route']['params']) => void) {
  const playRef = useRef(play);
  // Keep card callbacks stable while the loader and navigation state change.
  useLayoutEffect(() => { playRef.current = play; }, [play]);
  const pending = useRef<AbortController | null>(null);
  const [opening, setOpening] = useState(false);

  // Cancel the old request before it can navigate over another screen.
  const cancel = useCallback(() => {
    pending.current?.abort();
    pending.current = null;
    setOpening(false);
  }, []);

  useEffect(() => () => pending.current?.abort(), []);

  // Only a ready, eligible episode may receive the saved timestamp.
  const openDrama = useCallback(async (story: Story) => {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    setOpening(true);
    try {
      const { episodes, eligible, requiresUnlock, current, positionSeconds, lastReady } =
        await getPlaybackStart(story._id, request.signal);
      if (request.signal.aborted) return;
      const episode = current ?? episodes.find(item => item.episodeNumber === 1);
      if (!episode || !eligible.includes(episode.episodeNumber)) {
        showErrorAlert('No playable episode available for ' + story.title);
        return;
      }
      playRef.current({
        dramaId: story._id, seriesTitle: story.title, featuredCoverUrl: story.featuredCoverUrl, coverUrl: story.coverUrl, synopsis: story.synopsis,
        episodes, eligible, requiresUnlock, total: lastReady, episodeNumber: episode.episodeNumber, positionSeconds,
      });
    } catch {
      if (!request.signal.aborted) showErrorAlert('Could not open this series. Tap the series to retry.');
    } finally {
      if (!request.signal.aborted) {
        pending.current = null;
        setOpening(false);
      }
    }
  }, []);

  return { opening, openDrama, cancel };
}
