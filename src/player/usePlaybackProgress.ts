import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useEventListener } from 'expo';
import type { VideoPlayer, VideoPlayerStatus, TimeUpdateEventPayload } from 'expo-video';
import { reportView, saveHistory } from '../services/progress';
import type { WatchProgress } from './watchProgress';

export type Session = {
  dramaId: string;
  episodeNumber: number;
  thumbnailUrl?: string;
  progress: WatchProgress;
  playbackId?: string;
};

// Bridge native events to a session that survives signed URL replacement.
export function usePlaybackProgress(player: VideoPlayer, status: VideoPlayerStatus, session: Session, pictureActive: boolean) {
  const { dramaId, episodeNumber, thumbnailUrl, progress, playbackId } = session;
  const restored = useRef(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');

  // Restore once, after the playlist is ready, and restart completed episodes.
  useEffect(() => {
    if (restored.current || status !== 'readyToPlay') return;
    restored.current = true;
    if (progress.position > 0 && (!player.duration || progress.position < player.duration - 0.25)) {
      player.currentTime = progress.position;
    }
  }, [player, status, progress]);

  // Collect foreground playback deltas directly from the decoder clock.
  function observe({ currentTime }: TimeUpdateEventPayload) {
    if (!restored.current || !player.playing || player.status !== 'readyToPlay' || (!pictureActive && AppState.currentState !== 'active')) {
      progress.interrupt();
      return;
    }
    const sample = progress.observe(currentTime, performance.now(), player.playbackRate);
    if (sample && playbackId) {
      void reportView(playbackId, sample, progress.coverage());
    }
    const position = progress.checkpoint();
    if (position !== undefined) saveHistory(dramaId, episodeNumber, position, thumbnailUrl);
  }

  // Prevent samples from bridging playback interruptions.
  function interrupt() {
    progress.interrupt();
  }

  useEventListener(player, 'timeUpdate', observe);
  useEventListener(player, 'playingChange', interrupt);
  useEventListener(player, 'statusChange', interrupt);

  // Flush the last measured position even if the native player has already been released.
  useEffect(() => {
    // Persist the latest change before leaving the foreground or this episode.
    function flush() {
      progress.interrupt();
      const sample = progress.flushView();
      if (sample && playbackId) void reportView(playbackId, sample, progress.coverage());
      const position = progress.checkpoint(true);
      if (position !== undefined) saveHistory(dramaId, episodeNumber, position, thumbnailUrl);
    }

    // Exclude background time and save before the OS suspends JavaScript.
    function changeState(state: AppStateStatus) {
      setForeground(state === 'active');
      if (state !== 'active') flush();
    }

    const subscription = AppState.addEventListener('change', changeState);
    // Detach this episode and enqueue the exit checkpoint.
    return () => {
      subscription.remove();
      flush();
    };
  }, [progress, dramaId, episodeNumber, thumbnailUrl, playbackId]);

  return foreground || pictureActive;
}
