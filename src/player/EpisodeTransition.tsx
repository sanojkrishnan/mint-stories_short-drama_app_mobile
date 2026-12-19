import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { Animated, Easing, StyleSheet, View } from 'react-native';

// Reveal the decoded video over the same artwork that entered during the slide.
export function EpisodeTransition({ ready, children }: { ready: boolean; children: ReactNode }) {
  const opacity = useRef(new Animated.Value(0)).current;

  // Run entirely on the native animation driver after the first frame arrives.
  useEffect(() => {
    if (!ready) return;
    const fade = Animated.timing(opacity, {
      toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [opacity, ready]);

  return <Animated.View pointerEvents={ready ? 'auto' : 'none'} style={[StyleSheet.absoluteFill, { opacity }]}>
    {children}
  </Animated.View>;
}

// Keep this tiny bundled loop silent and independent of episode playback and analytics.
function initializeLoop(player: VideoPlayer) {
  player.muted = true;
  player.audioMixingMode = 'mixWithOthers';
  player.loop = true;
  player.play();
}

// Show the loading video over the current poster or buffered frame.
function LoadingVideo() {
  const player = useVideoPlayer(require('./loading.mp4'), initializeLoop);
  const [ready, setReady] = useState(false);
  return <View pointerEvents="none" accessible accessibilityRole="progressbar" accessibilityLabel="Loading episode"
    style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
    <View style={{ width: 80, height: 80, borderRadius: 40, overflow: 'hidden' }}>
      <EpisodeTransition ready={ready}>
        <VideoView player={player} surfaceType="textureView" nativeControls={false} allowsPictureInPicture={false}
          onFirstFrameRender={() => setReady(true)} style={StyleSheet.absoluteFill} />
      </EpisodeTransition>
    </View>
  </View>;
}

// Avoid flashing a loader when a cached episode starts promptly.
export function LoadingIndicator() {
  const [visible, setVisible] = useState(false);
  // Cancel the delayed indicator when playback wins the race.
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 350);
    return () => clearTimeout(timer);
  }, []);
  return visible ? <LoadingVideo /> : null;
}
