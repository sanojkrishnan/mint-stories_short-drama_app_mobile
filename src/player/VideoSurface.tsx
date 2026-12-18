import { type RefObject, useEffect, useRef, useState } from 'react';
import { useEvent, useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Playback } from '../services/playback';
import { colors } from '../theme/colors';
import { reportView, waitForViews } from '../services/progress';
import { PauseBanner } from './PauseBanner';
import { SeekBar } from './SeekBar';
import { usePlaybackProgress, type Session } from './usePlaybackProgress';

// Request regular progress events while the native HLS decoder is active.
function initializePlayer(player: VideoPlayer) {
  player.timeUpdateEventInterval = 0.25;
}

type Props = {
  setBanner: (visible: boolean) => void;
  title: string;
  synopsis?: string;
  onFirstFrame: () => void;
  source: Playback;
  session: Session;
  onError: () => void;
  next: () => void;
  replay: () => void;
  wantsPlayback: RefObject<boolean>;
  suspended: boolean;
};

// Bind controls to the native player for the lifetime of one signed URL.
export function VideoSurface({ setBanner, title, synopsis, onFirstFrame, source, session,
  onError, next, replay, suspended, wantsPlayback }: Props) {
  const player = useVideoPlayer({ uri: source.url, contentType: 'hls' }, initializePlayer);
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const progress = useEvent(player, 'timeUpdate');
  const duration = Number.isFinite(player.duration) ? player.duration : 0;
  const position = progress?.currentTime ?? 0;
  const foreground = usePlaybackProgress(player, status, session);
  const ended = useRef(false);
  const [space, setSpace] = useState(false);

  const mounted = useRef(true);
  // Ignore late acknowledgements after a swipe or exit.
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Let the server record completion before requesting the next episode.
  async function finishEpisode() {
    if (ended.current) return;
    ended.current = true;
    wantsPlayback.current = false;
    const sample = session.progress.observe(duration, performance.now()) ?? session.progress.flushView();
    if (sample && session.playbackId) void reportView(session.playbackId, sample, session.progress.coverage());
    if (duration > 0) session.progress.seek(duration);
    await waitForViews();
    if (mounted.current) next();
  }

  useEventListener(player, 'playToEnd', finishEpisode);

  // Pause under the picker without overriding a manual pause when it closes.
  useEffect(() => {
    if (!foreground || suspended || !wantsPlayback.current) player.pause();
    else player.play();
  }, [player, suspended, foreground, wantsPlayback]);

  // Route native stream errors to the same retry flow as network failures.
  useEffect(() => {
    if (status === 'error') onError();
  }, [status, onError]);

  // Toggle playback from anywhere on the picture.
  function togglePlayback() {
    wantsPlayback.current = !player.playing;
    if (player.playing) player.pause();
    else if (ended.current) replay();
    else player.play();
  }

  // Seek directly to the chosen media time.
  function seek(seconds: number) {
    ended.current = false;
    session.progress.seek(seconds);
    player.currentTime = seconds;
  }

  // Avoid a flash of pause controls during decoder startup and page changes.
  const paused = !suspended && !isPlaying && !wantsPlayback.current && status === 'readyToPlay';

  return (
    <View style={styles.surface} onLayout={({ nativeEvent: { layout } }) =>
      setSpace(layout.width >= 320 && layout.height >= 540)}>
      <VideoView surfaceType="textureView" useExoShutter={false} player={player} style={StyleSheet.absoluteFill} onFirstFrameRender={onFirstFrame}
        contentFit="cover" nativeControls={false} />
      <Pressable style={styles.tap} onPress={togglePlayback} accessibilityRole="button"
        accessibilityLabel={isPlaying ? 'Pause' : 'Play'}>
        {status !== 'readyToPlay'
          ? <ActivityIndicator accessibilityLabel="Buffering" size="large" color={colors.background} />
          : paused && <View style={styles.play}><View style={styles.disc} /><Text style={styles.triangle}>▶</Text></View>}
      </Pressable>
      {source.allowBanner && space && foreground && !ended.current && paused && <PauseBanner setBanner={setBanner} />}
      <View style={styles.controls}>
        {paused && (
          <View style={styles.details}>
            <Text numberOfLines={1} style={styles.title}>{title}</Text>
            {!!synopsis && <Text numberOfLines={2} style={styles.synopsis}>{synopsis}</Text>}
          </View>
        )}
        <SeekBar position={position} duration={duration} onSeek={seek} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { flex: 1 },
  tap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  play: { width: 60, height: 60, justifyContent: 'center', alignItems: 'center' },
  disc: { ...StyleSheet.absoluteFill, backgroundColor: colors.ink, opacity: 0.48, borderRadius: 30 },
  triangle: { color: colors.background, fontSize: 26, marginLeft: 4 },
  details: { marginRight: 64, gap: 5 },
  synopsis: { color: colors.background, fontSize: 13, lineHeight: 18, textShadowColor: colors.ink, textShadowRadius: 4 },
  controls: { position: 'absolute', left: 16, right: 16, bottom: 0 },
  title: { fontSize: 16, fontWeight: '700', color: colors.background,
    textShadowColor: colors.ink, textShadowRadius: 5 },
});
