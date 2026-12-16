import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from './colors';

// Keep the rotating icon visible on top of the expanding circle.
export function ThemeIcon({ target, entering = false }: { target: boolean; entering?: boolean }) {
  const [value] = useState(() => new Animated.Value(Number(entering ? !target : target)));

  // Rotate and crossfade both icons together.
  useEffect(() => {
    const animation = Animated.timing(value, {
      toValue: Number(target), duration: 300, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true,
    });
    animation.start();
    // Release the animation when leaving the screen.
    return () => animation.stop();
  }, [target, value]);

  // Mirror the sun and moon transitions.
  function iconStyle(moon: boolean) {
    return {
      opacity: moon ? value : Animated.subtract(1, value),
      transform: [
        { rotate: value.interpolate({ inputRange: [0, 1], outputRange: moon ? ['-90deg', '0deg'] : ['0deg', '90deg'] }) },
      ],
    };
  }

  return (
    <>
      <Animated.View style={[styles.icon, iconStyle(false)]}>
        <Svg width={28} height={28} viewBox="0 0 24 24">
          <Circle cx={12} cy={12} r={5} fill={colors.primary} />
          <Path d="M12 1v2M12 21v2M1 12h2M21 12h2M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2"
            stroke={colors.primary} strokeWidth={2} strokeLinecap="round" />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.icon, iconStyle(true)]}>
        <Svg width={28} height={28} viewBox="0 0 24 24">
          <Path d="M21 14A10 10 0 0 1 10 3A9 9 0 1 0 21 14Z" fill={colors.background} />
        </Svg>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  icon: { position: 'absolute', top: 9, left: 9 },
});
