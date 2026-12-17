import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Easing, StyleSheet } from 'react-native';
import { colors } from '../theme/colors';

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

// Avoid flashing a spinner when a cached episode starts promptly.
export function LoadingIndicator() {
  const [visible, setVisible] = useState(false);
  // Cancel the delayed indicator when playback wins the race.
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 350);
    return () => clearTimeout(timer);
  }, []);
  return visible ? <ActivityIndicator pointerEvents="none" style={StyleSheet.absoluteFill}
    accessibilityLabel="Loading episode" color={colors.background} /> : null;
}
