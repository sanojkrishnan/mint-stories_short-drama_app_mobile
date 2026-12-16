import { memo, useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';
import { arrow, letters, lower } from './VoxmintArtwork';

const easeInOut = Easing.bezier(0.4, 0, 0.2, 1);
const expandEase = Easing.bezier(0.45, 0, 0.55, 1);

const expandAt = 2800;
const coveredAt = expandAt + 500;
const finishAt = coveredAt + 150;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const outlineEase = Easing.bezier(0.42, 0, 0.58, 1);
const fillEase = Easing.bezier(0, 0, 0.58, 1);

// Trace both V contours together, then fill them using the website's easing.
function ArrowMark({ size }: { size: number }) {
  // Isolate SVG updates from the native wordmark and dot timeline.
  const [elapsed] = useState(() => new Animated.Value(0));

  // Run the one-second stroke and half-second fill on a shared clock.
  useEffect(() => {
    elapsed.setValue(0);
    const animation = Animated.timing(elapsed, {
      toValue: 1500, duration: 1500, easing: Easing.linear, useNativeDriver: false,
    });
    animation.start();
    // Stop drawing if the intro is dismissed early.
    return () => animation.stop();
  }, [elapsed]);

  // Use each contour's measured perimeter to emulate SVG pathLength="1".
  function contour(path: string, length: number) {
    return (
      <AnimatedPath d={path} stroke={colors.primary} strokeWidth={1.5} fill={colors.primary}
        strokeDasharray={[length, length]}
        strokeDashoffset={elapsed.interpolate({
          inputRange: [0, 1000], outputRange: [length, 0], extrapolate: 'clamp', easing: outlineEase,
        })}
        fillOpacity={elapsed.interpolate({
          inputRange: [1000, 1500], outputRange: [0, 1], extrapolate: 'clamp', easing: fillEase,
        })} />
    );
  }

  return (
    <Svg width={size} height={size * 108 / 106} viewBox="0 0 106 108">
      {contour(lower, 323.1)}
      {contour(arrow, 298.62)}
    </Svg>
  );
}

// Preserve each letter's position in the original wordmark.
function renderLetter(path: string, index: number) {
  return <Path key={index} d={path} fill={colors.primary} stroke={colors.primary} />;
}

// Keep session updates from rebuilding the animation while the app starts.
export const CompanyIntro = memo(function CompanyIntro({ onFinish }: { onFinish: () => void }) {
  const palette = usePalette();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const availableWidth = width - insets.left - insets.right;
  const availableHeight = height - insets.top - insets.bottom;
  const size = Math.max(1, Math.min(68, availableWidth * 0.18, availableHeight * 0.32));
  const centerX = insets.left + availableWidth / 2;
  const centerY = insets.top + availableHeight / 2;
  const markHeight = size * 108 / 106;

  // Drive the slide, wordmark and dot from one native clock.
  const [time] = useState(() => new Animated.Value(0));

  // Start after layout and stop cleanly if the app root is replaced.
  useEffect(() => {
    time.setValue(0);
    const animation = Animated.timing(time, {
      toValue: finishAt, duration: finishAt, easing: Easing.linear, useNativeDriver: true,
    });
    // Hand off only after the expanding dot has faded completely.
    animation.start(({ finished }) => {
      if (finished) onFinish();
    });
    // Release the native animation on unmount.
    return () => animation.stop();
  }, [time, onFinish]);

  // Map the shared clock to each motion's millisecond interval.
  function phase(inputRange: number[], outputRange: number[], easing = easeInOut) {
    return time.interpolate({ inputRange, outputRange, easing, extrapolate: 'clamp' });
  }

  // Place the dot in screen coordinates so its expansion cannot clip to the wordmark.
  const unit = size * 3 / 1819;
  const radius = 44 * unit;
  const x = centerX - size + 1298.5 * unit;
  const y = centerY + (98.5 - 501 / 2) * unit;
  const reach = 1.15 * Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  // Cache a modest circle so the growing edge stays smooth without a screen-sized texture.
  const baseRadius = 128;
  // Hide Voxmint behind the fully opaque circle before revealing Mint Stories.
  const backdropOpacity = phase([coveredAt - 12, coveredAt], [1, 0]);
  const dotOpacity = phase([2180, expandAt, coveredAt - 12, coveredAt], [0, 1, 1, 0], expandEase);
  const screenOpacity = phase([coveredAt - 30, coveredAt - 12, coveredAt, finishAt], [0, 1, 1, 0]);
  // Reserve a side margin even at the widest point of the wordmark entrance.
  const slideRoom = Math.max(0, availableWidth * 0.45 - 2 * size);
  const nameTravel = Math.min(size * 0.5, slideRoom);
  const nameShift = phase([2100, 2700], [nameTravel, 0]);
  const nameScale = phase([2100, 2800], [0.9, 1]);
  const nameOpacity = phase([2100, 2800], [0, 1]);

  // Follow the letter spacing until the dot starts its independent expansion.
  const scaleOffset = Animated.subtract(nameScale, 1);
  const dotShiftX = Animated.add(nameShift, Animated.multiply(scaleOffset, x - centerX - size / 2));
  const dotShiftY = Animated.multiply(scaleOffset, y - centerY);

  return (
    <View style={styles.screen} accessible accessibilityLabel="Voxmint">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: palette.surface, opacity: backdropOpacity }]}>
        <Animated.View renderToHardwareTextureAndroid style={[styles.mark, {
          width: size, height: markHeight, left: centerX - 2 * size, top: centerY - markHeight / 2,
          opacity: phase([0, 500], [0, 1]),
          transform: [{ translateX: phase([1700, 2700], [size * 1.5, 0]) }],
        }]}>
          <ArrowMark size={size} />
        </Animated.View>
        <Animated.View renderToHardwareTextureAndroid style={{
          position: 'absolute', left: centerX - size, top: centerY - size / 2,
          width: size * 3, height: size, opacity: nameOpacity,
          transform: [{ translateX: nameShift }, { scale: nameScale }],
        }}>
          <Svg width={size * 3} height={size} viewBox="0 0 1819 501">
            {letters.map(renderLetter)}
          </Svg>
        </Animated.View>
      </Animated.View>
      <Animated.View renderToHardwareTextureAndroid style={[styles.dot, {
        width: baseRadius * 2, height: baseRadius * 2, borderRadius: baseRadius,
        left: x - baseRadius, top: y - baseRadius,
        opacity: dotOpacity,
        transform: [
          { translateX: dotShiftX },
          { translateY: Animated.add(dotShiftY, phase([2180, 2500, 2650, 2800], [-radius, 0, -radius / 2, 0])) },
          { scale: phase([expandAt, coveredAt], [radius / baseRadius, reach / baseRadius], expandEase) },
        ],
      }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.primary, opacity: screenOpacity }]} />
    </View>
  );
});

const styles = StyleSheet.create({
  dot: { position: 'absolute', backgroundColor: colors.primary },
  mark: { position: 'absolute', overflow: 'hidden' },
  screen: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
});
