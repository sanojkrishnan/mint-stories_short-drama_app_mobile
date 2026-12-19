import { useEffect, useRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import { colors } from '../theme/colors';

// Animate a confirmed change without moving the count or replaying an existing like.
export function LikeHeart({ selected, children }: { selected: boolean; children: ReactNode }) {
  const previous = useRef(selected);
  const phase = useRef(new Animated.Value(1)).current;
  const reduced = useRef(false);

  // Respect changes to the device motion preference during playback.
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { reduced.current = value; });
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { reduced.current = value; });
    return () => listener.remove();
  }, []);

  // Run the pop and expanding ring together on the native animation driver.
  useEffect(() => {
    if (previous.current === selected) return;
    previous.current = selected;
    if (reduced.current) return;
    phase.setValue(0);
    const animation = Animated.timing(phase, {
      toValue: 1, duration: selected ? 450 : 200, easing: Easing.out(Easing.quad), useNativeDriver: true,
    });
    animation.start();
    return () => { animation.stop(); phase.setValue(1); };
  }, [selected, phase]);

  const scale = phase.interpolate({ inputRange: [0, 0.25, 0.55, 0.85, 1],
    outputRange: selected ? [1, 0.8, 1.38, 0.94, 1] : [1, 0.86, 0.8, 0.95, 1] });
  return <View pointerEvents="none">
    {selected && <Animated.View style={{ position: 'absolute', width: 29, height: 29, borderRadius: 15,
      borderWidth: 1.5, borderColor: colors.primary,
      opacity: phase.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 0] }),
      transform: [{ scale: phase.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.9] }) }] }} />}
    <Animated.View style={{ transform: [{ scale }] }}>{children}</Animated.View>
  </View>;
}
