import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import type { HomeProps, LibraryProps } from '../navigation/HomeStack';
import { getPlaybackStart } from '../services/drama';
import type { Story } from '../services/home';

// Resolve the last saved position before mounting a single player route.
export function useOpenSeries(navigation: HomeProps['navigation'] | LibraryProps['navigation']) {
  const pending = useRef<AbortController | null>(null);
  const [opening, setOpening] = useState(false);

  // Prevent a late response from opening playback over another tab.
  useEffect(() => {
    const unsubscribe = navigation.addListener('blur', () => {
      pending.current?.abort();
      pending.current = null;
      setOpening(false);
    });
    return () => {
      unsubscribe();
      pending.current?.abort();
    };
  }, [navigation]);

  // Only a ready, eligible episode may receive the saved timestamp.
  async function openDrama(story: Story) {
    if (pending.current) return;
    const request = new AbortController();
    pending.current = request;
    setOpening(true);
    try {
      const { episodes, eligible, requiresUnlock, current, positionSeconds, lastReady } =
        await getPlaybackStart(story._id, request.signal);
      if (request.signal.aborted || !navigation.isFocused()) return;
      const episode = current ?? episodes.find(item => item.episodeNumber === 1);
      if (!episode || !eligible.includes(episode.episodeNumber)) {
        Alert.alert('No playable episode available', story.title);
        return;
      }
      navigation.navigate('Player', {
        dramaId: story._id, seriesTitle: story.title, featuredCoverUrl: story.featuredCoverUrl, coverUrl: story.coverUrl, synopsis: story.synopsis,
        episodes, eligible, requiresUnlock, total: lastReady, episodeNumber: episode.episodeNumber, positionSeconds,
      });
    } catch {
      if (!request.signal.aborted) Alert.alert('Could not open this series', 'Tap the series to retry.');
    } finally {
      if (!request.signal.aborted) {
        pending.current = null;
        setOpening(false);
      }
    }
  }

  return { opening, openDrama };
}
