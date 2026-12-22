import { Animated, StyleSheet, View } from 'react-native';
import { colors } from './colors';
import { usePalette } from './ThemeProvider';

type Props = { count: number; index: number; interval: number; offset: Animated.Value };
const spacing = 16;

// Slide a compact window of dots under the marker for longer catalogues.
export function PageDots({ count, index, interval, offset }: Props) {
  const { text } = usePalette();
  if (count < 2 || interval <= 0) return null;
  const visible = Math.min(count, 7);
  const end = count - 1;
  const shift = count > visible ? offset.interpolate({
    inputRange: [3 * interval, (end - 3) * interval],
    outputRange: [0, -(count - visible) * spacing], extrapolate: 'clamp',
  }) : 0;
  const position = offset.interpolate({
    inputRange: [0, end * interval], outputRange: [0, end * spacing], extrapolate: 'clamp',
  });
  return <View accessible accessibilityLabel={'Page ' + (index + 1) + ' of ' + count}
    style={[styles.viewport, { width: visible * spacing }]}>
    <Animated.View style={[styles.row, { width: count * spacing, transform: [{ translateX: shift }] }]}>
      {Array.from({ length: count }, (_, page) =>
        <View key={page} style={[styles.dot, { backgroundColor: text + '42' }]} />)}
      <Animated.View style={[styles.marker, { transform: [{ translateX: position }] }]} />
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  viewport: { overflow: 'hidden', alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', height: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, marginHorizontal: 5 },
  marker: { position: 'absolute', left: 1, height: 7, width: 14, borderRadius: 4, backgroundColor: colors.primary },
});
