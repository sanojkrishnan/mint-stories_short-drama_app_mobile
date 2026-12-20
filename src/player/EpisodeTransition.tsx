import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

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
