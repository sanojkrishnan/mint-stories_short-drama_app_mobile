import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { colors } from '../theme/colors';

type Props = { position: number; duration: number; onSeek: (seconds: number) => void };

// Let viewers jump to any point on the measured track.
export function SeekBar({ position, duration, onSeek }: Props) {
  const [width, setWidth] = useState(0);
  const fraction = duration > 0 ? Math.min(1, Math.max(0, position / duration)) : 0;

  // Recalculate the tap target after layout changes.
  function measure(event: LayoutChangeEvent) {
    setWidth(event.nativeEvent.layout.width);
  }

  // Convert a tap into a bounded position.
  function jump(event: GestureResponderEvent) {
    if (width && duration > 0) onSeek(Math.max(0, Math.min(1, event.nativeEvent.locationX / width)) * duration);
  }

  return (
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Seek" accessibilityValue={{ now: Math.round(fraction * 100), min: 0, max: 100 }} style={styles.target}
        onLayout={measure} onPress={jump}>
        <View pointerEvents="none" style={styles.track}>
          <View style={styles.remaining} />
          <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  target: { flex: 1, height: 44, justifyContent: 'flex-end' },
  track: { height: 3 },
  remaining: { ...StyleSheet.absoluteFill, opacity: 0.32, backgroundColor: colors.background },
  fill: { height: 3, borderTopRightRadius: 3, backgroundColor: colors.primary,
    shadowColor: colors.primary, shadowRadius: 4, shadowOpacity: 0.8 },
});
