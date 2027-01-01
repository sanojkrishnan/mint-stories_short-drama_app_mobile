import { renewalDelay } from './renewalDelay';
import { PausedIcon, VideoBlurTarget } from './PlaybackIcon';
import { PlaybackDetails } from './PlaybackDetails';
import { type ComponentRef, type RefObject, useEffect, useRef, useState } from 'react';
import { useEvent, useEventListener } from 'expo';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { VideoLoader } from '../loading/VideoLoader';
import { Animated, AppState, Platform, Easing, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Playback } from '../services/playback';
import { colors } from '../theme/colors';
import { reportView } from '../services/progress';
import { ControlLayer, usePlayerControls } from './PlayerControls';
import { PictureButton, usePictureInPicture } from './PictureInPicture';
import { SeekBar } from './SeekBar';
import { pictureFrame, portraitSurface, videoFit } from './videoLayout';
import { usePlaybackProgress, type Session } from './usePlaybackProgress';

// Request regular progress events while the native HLS decoder is active.
function initializePlayer(player: VideoPlayer) {
  player.timeUpdateEventInterval = 0.25;
}

type Props = {
  rendered: boolean;
  speed: number;
  title: string;
  synopsis?: string;
  onFirstFrame: () => void;
  source: Playback;
  session: Session;
  onError: () => void;
  next: () => void;
  replay: () => void;
  renew: () => void;
  wantsPlayback: RefObject<boolean>;
  suspended: boolean;
};

// Bind controls to the native player for the lifetime of one signed URL.
export function VideoSurface({ rendered, speed, title, synopsis, onFirstFrame, source, session,
  onError, next, replay, renew, suspended, wantsPlayback }: Props) {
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
  const picture = usePictureInPicture();
  const autoPicture = picture.allowed && rendered && !suspended && isPlaying;
  const foreground = usePlaybackProgress(player, status, session, picture.active);
  // Keep one renewal deadline per URL. Paused and finished players need no periodic requests.
  const loadedAt = useRef(Date.now());
  useEffect(() => {
    if (!rendered || !isPlaying || suspended || (!foreground && !picture.active)) return;
    const delay = renewalDelay(source, loadedAt.current, Date.now());
    if (delay === undefined) return;
    const timeout = setTimeout(renew, delay);
    return () => clearTimeout(timeout);
  }, [source, rendered, isPlaying, suspended, foreground, picture.active, renew]);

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
  const { videoTrack } = useEvent(player, 'videoTrackChange', { videoTrack: player.videoTrack });
  const android = Platform.OS === 'android';
  const portrait = android ? portraitSurface(viewport, videoTrack?.size) : undefined;
  const frame = portrait ?? (picture.active && !android ? pictureFrame(viewport) : undefined);
  const fit = portrait && !picture.active ? 'cover' : videoFit(viewport, videoTrack?.size, picture.active);

  const mounted = useRef(true);
  // Ignore late acknowledgements after a swipe or exit.
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // Flush analytics without blocking automatic advancement.
  function finishEpisode() {
    if (ended.current) return;
    ended.current = true;
    timer.advance();
    wantsPlayback.current = false;
    const sample = session.progress.observe(duration, performance.now(), player.playbackRate) ?? session.progress.flushView();
    if (sample && session.playbackId) void reportView(session.playbackId, sample, session.progress.coverage());
    if (duration > 0) session.progress.seek(duration);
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

  // A dismissed floating window must not inherit the entry grace period.
  function stopPicture() {
    if (AppState.currentState !== 'active') player.pause();
    picture.stopped();
  }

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
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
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
      <VideoBlurTarget ref={blurTarget} style={StyleSheet.absoluteFill} pointerEvents="none">
        <VideoView ref={picture.view} allowsPictureInPicture={picture.allowed}
          startsPictureInPictureAutomatically={autoPicture}
          onPictureInPictureStart={picture.started} onPictureInPictureStop={stopPicture}
          surfaceType="textureView" useExoShutter={false} player={player}
          style={frame ? { position: 'absolute', ...frame } : StyleSheet.absoluteFill}
          onFirstFrameRender={onFirstFrame} contentFit={fit} nativeControls={false} />
      </VideoBlurTarget>
      <Pressable style={styles.tap} onPress={togglePlayback} accessibilityRole="button"
        accessibilityLabel={hidden ? 'Show controls' : isPlaying ? 'Pause' : 'Play'}>
        {status !== 'readyToPlay'
          ? rendered && <VideoLoader />
          : <Animated.View pointerEvents="none" style={{ opacity: pauseOpacity,
            transform: [{ scale: pauseOpacity.interpolate({ inputRange: [0, 1], outputRange: [0.84, 1] }) }] }}>
            <PausedIcon paused={paused} target={blurTarget} />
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
      <PlaybackDetails title={title} synopsis={synopsis} />
      <SeekBar position={position} duration={duration} onSeek={seek} />
      </ControlLayer>
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { flex: 1, overflow: 'hidden', backgroundColor: colors.playerBlack },
  right: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '50%' },
  boost: { position: 'absolute', top: '16%', alignSelf: 'center', color: colors.background, fontSize: 20,
    fontWeight: '800', backgroundColor: colors.ink + 'BB', paddingHorizontal: 16, paddingVertical: 5, borderRadius: 18 },
  tap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
