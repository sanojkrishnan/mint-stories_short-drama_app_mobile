import { type RefObject, useEffect, useRef, useState } from 'react';
import { useEvent, useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { VideoLoader } from '../loading/VideoLoader';
import { Animated, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Playback } from '../services/playback';
import { colors } from '../theme/colors';
import { reportView, waitForViews } from '../services/progress';
import { ControlLayer, usePlayerControls } from './PlayerControls';
import { PictureButton, usePictureInPicture } from './PictureInPicture';
import { PauseBanner } from './PauseBanner';
import { SeekBar } from './SeekBar';
import { usePlaybackProgress, type Session } from './usePlaybackProgress';

// Request regular progress events while the native HLS decoder is active.
function initializePlayer(player: VideoPlayer) {
  player.timeUpdateEventInterval = 0.25;
}

type Props = {
  rendered: boolean;
  speed: number;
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
export function VideoSurface({ rendered, speed, setBanner, title, synopsis, onFirstFrame, source, session,
  onError, next, replay, suspended, wantsPlayback }: Props) {
  const player = useVideoPlayer({ uri: source.url, contentType: 'hls' }, initializePlayer);
  const [boost, setBoost] = useState(false);
  const { hidden, timer, scrubbing } = usePlayerControls();
  // Change speed without replacing the playlist or seeking.
  useEffect(() => {
    player.preservesPitch = true;
    player.playbackRate = boost ? 2 : speed;
  }, [player, speed, boost]);

  const { status } = useEvent(player, 'statusChange', { status: player.status });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const progress = useEvent(player, 'timeUpdate');
  const duration = Number.isFinite(player.duration) ? player.duration : 0;
  const position = progress?.currentTime ?? 0;
  const picture = usePictureInPicture(source.vipUntil);
  const autoPicture = picture.allowed && !suspended && isPlaying;
  const foreground = usePlaybackProgress(player, status, session, picture.active);
  // Release the temporary rate on interruption even if the finger never lifts.
  useEffect(() => {
    if (suspended || !foreground || picture.active || scrubbing || !isPlaying) setBoost(false);
  }, [suspended, foreground, picture.active, scrubbing, isPlaying]);

  const timing = !scrubbing && rendered && isPlaying && status === 'readyToPlay' && foreground && !suspended && !picture.active;

  // Keep hidden controls hidden across buffering, decoder changes and automatic slides.
  useEffect(() => {
    if (timing) timer.start();
    return timer.suspend;
  }, [timer, timing]);

  const ended = useRef(false);
  const window = useWindowDimensions();
  const [viewport, setViewport] = useState({ width: window.width, height: window.height });
  const space = viewport.width >= 320 && viewport.height >= 540;
  // Cover the inline viewport while retaining a 9:16 native surface for Android PiP.
  const frameWidth = picture.active
    ? Math.min(viewport.width, viewport.height * 9 / 16)
    : Math.max(viewport.width, viewport.height * 9 / 16);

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
    timer.advance();
    wantsPlayback.current = false;
    const sample = session.progress.observe(duration, performance.now(), player.playbackRate) ?? session.progress.flushView();
    if (sample && session.playbackId) void reportView(session.playbackId, sample, session.progress.coverage());
    if (duration > 0) session.progress.seek(duration);
    await waitForViews();
    if (mounted.current && ended.current) next();
  }

  useEventListener(player, 'playToEnd', finishEpisode);

  // Pause under the picker without overriding a manual pause when it closes.
  useEffect(() => {
    if (scrubbing || suspended || !wantsPlayback.current) player.pause();
    else if (foreground) player.play();
    else if (picture.allowed) {
      // Native window entry can arrive after the app loses foreground focus.
      const timeout = setTimeout(() => player.pause(), 1200);
      return () => clearTimeout(timeout);
    } else player.pause();
  }, [player, scrubbing, suspended, foreground, wantsPlayback, picture.allowed]);

  // Route native stream errors to the same retry flow as network failures.
  useEffect(() => {
    if (status === 'error') onError();
  }, [status, onError]);

  // Reveal hidden controls before allowing another tap to pause.
  function togglePlayback() {
    if (timer.reveal()) return;
    wantsPlayback.current = !player.playing;
    if (player.playing) { timer.stop(); player.pause(); }
    else if (ended.current) replay();
    else player.play();
  }

  // Seek directly to the chosen media time.
  function seek(seconds: number) {
    if (!Number.isFinite(seconds) || duration <= 0) return;
    ended.current = false;
    session.progress.seek(seconds);
    player.currentTime = seconds;
  }

  // Avoid a flash of pause controls during decoder startup and page changes.
  const paused = !hidden && !suspended && !isPlaying && !wantsPlayback.current && status === 'readyToPlay';
  const pauseOpacity = useRef(new Animated.Value(0)).current;

  // Ease the central play button and episode information in and out together.
  useEffect(() => {
    const motion = Animated.timing(pauseOpacity, {
      toValue: paused ? 1 : 0, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true,
    });
    motion.start();
    return () => motion.stop();
  }, [paused, pauseOpacity]);

  return (
    <View style={styles.surface} onLayout={({ nativeEvent: { layout } }) =>
      layout.width > 0 && layout.height > 0 && setViewport({ width: layout.width, height: layout.height })}>
      <VideoView ref={picture.view} allowsPictureInPicture={picture.allowed}
        startsPictureInPictureAutomatically={autoPicture}
        onPictureInPictureStart={picture.started} onPictureInPictureStop={picture.stopped}
        surfaceType="textureView" useExoShutter={false} player={player} style={{ width: frameWidth, aspectRatio: 9 / 16, position: 'absolute',
          left: (viewport.width - frameWidth) / 2, top: (viewport.height - frameWidth * 16 / 9) / 2 }}
        onFirstFrameRender={onFirstFrame} contentFit="cover" nativeControls={false} />
      <Pressable style={styles.tap} onPress={togglePlayback} accessibilityRole="button"
        accessibilityLabel={hidden ? 'Show controls' : isPlaying ? 'Pause' : 'Play'}>
        {status !== 'readyToPlay'
          ? rendered && <VideoLoader />
          : <Animated.View pointerEvents="none" style={[styles.play, { opacity: pauseOpacity,
            transform: [{ scale: pauseOpacity.interpolate({ inputRange: [0, 1], outputRange: [0.84, 1] }) }] }]}>
            <View style={styles.disc} /><Text style={styles.triangle}>{'\u25b6'}</Text>
          </Animated.View>}
      </Pressable>
      {isPlaying && !suspended && !picture.active && (
        <Pressable accessible={false} style={styles.right} onPress={togglePlayback}
          delayLongPress={350} onLongPress={() => setBoost(true)} onPressOut={() => setBoost(false)} />
      )}
      {boost && <Text pointerEvents="none" style={styles.boost}>2x</Text>}
      <ControlLayer>
      {picture.allowed && !picture.active && !suspended && status === 'readyToPlay' &&
        <PictureButton open={() => {
          if (!player.playing) {
            wantsPlayback.current = true;
            player.play();
          }
          void picture.open();
        }} />}
      {source.allowBanner && space && foreground && !ended.current && paused && <PauseBanner setBanner={setBanner} />}
      <View pointerEvents="box-none" style={styles.controls}>
        <Animated.View pointerEvents="none" accessibilityElementsHidden={!paused}
          importantForAccessibility={paused ? 'auto' : 'no-hide-descendants'}
          style={[styles.details, { opacity: pauseOpacity,
            transform: [{ translateY: pauseOpacity.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
            <Text numberOfLines={1} style={styles.title}>{title}</Text>
            {!!synopsis && <Text numberOfLines={2} style={styles.synopsis}>{synopsis}</Text>}
        </Animated.View>
      </View>
      <SeekBar position={position} duration={duration} onSeek={seek} />
      </ControlLayer>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { flex: 1, overflow: 'hidden', backgroundColor: colors.darkSurface },
  right: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '50%' },
  boost: { position: 'absolute', top: '16%', alignSelf: 'center', color: colors.background, fontSize: 20,
    fontWeight: '800', backgroundColor: colors.ink + 'BB', paddingHorizontal: 16, paddingVertical: 5, borderRadius: 18 },
  tap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  play: { width: 60, height: 60, justifyContent: 'center', alignItems: 'center' },
  disc: { ...StyleSheet.absoluteFill, backgroundColor: colors.ink, opacity: 0.48, borderRadius: 30 },
  triangle: { color: colors.background, fontSize: 26, marginLeft: 4 },
  details: { marginLeft: 16, marginRight: 80, gap: 5 },
  synopsis: { color: colors.background, fontSize: 13, lineHeight: 18, textShadowColor: colors.ink, textShadowRadius: 4 },
  controls: { position: 'absolute', left: 0, right: 0, bottom: 3 },
  title: { fontSize: 16, fontWeight: '700', color: colors.background,
    textShadowColor: colors.ink, textShadowRadius: 5 },
});
