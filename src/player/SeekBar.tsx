import { seekFraction, reachedTarget } from './seekPosition';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { colors } from '../theme/colors';
import { usePlayerControls } from './PlayerControls';

type Props = { position: number; duration: number; onSeek: (seconds: number) => void };

// Preview the drag locally and issue one decoder seek on release.
export function SeekBar({ position, duration, onSeek }: Props) {
  const track = useRef<ComponentRef<typeof View>>(null);
  const left = useRef<number | undefined>(undefined);
  const drag = useRef<{ left: number; width: number; fraction: number } | null>(null);
  const [target, setTarget] = useState<number>();
  const [width, setWidth] = useState(0);
  const [preview, setPreview] = useState<number>();
  const { setScrubbing } = usePlayerControls();
  const fraction = preview ?? (duration > 0 ? Math.min(1, Math.max(0, (target ?? position) / duration)) : 0);

  // Wait for native confirmation, but recover if the decoder cannot land exactly.
  useEffect(() => {
    if (target === undefined) return;
    const timeout = setTimeout(() => setTarget(undefined), 1800);
    return () => clearTimeout(timeout);
  }, [target]);
  useEffect(() => {
    if (target !== undefined && reachedTarget(position, target)) setTarget(undefined);
  }, [position, target]);
  const active = preview !== undefined;

  // Release the pager if a decoder change interrupts the gesture.
  useEffect(() => () => setScrubbing(false), [setScrubbing]);

  // Freeze the origin for the whole gesture and follow the finger outside the track.
  function move(event: GestureResponderEvent) {
    const gesture = drag.current;
    if (!gesture) return;
    gesture.fraction = seekFraction(event.nativeEvent.pageX, gesture.left, gesture.width, gesture.fraction);
    setPreview(gesture.fraction);
  }

  // Keep the visible controls and the current episode fixed until release.
  function begin(event: GestureResponderEvent) {
    const { pageX, locationX } = event.nativeEvent;
    drag.current = { left: left.current ?? pageX - locationX, width, fraction };
    setScrubbing(true);
    move(event);
  }

  // Cancel without moving playback when another view takes the responder.
  function cancel() {
    drag.current = null;
    setPreview(undefined);
    setScrubbing(false);
  }

  // Keep the same visual feedback for screen reader adjustments.
  function jump(seconds: number) {
    if (!(duration > 0) || !Number.isFinite(seconds)) return;
    const destination = Math.min(duration, Math.max(0, seconds));
    setTarget(destination);
    onSeek(destination);
  }

  // Commit the last tracked point even when release carries no valid coordinates.
  function commit() {
    if (drag.current) jump(drag.current.fraction * duration);
    cancel();
  }

  return <View ref={track} collapsable={false} style={styles.target} accessibilityRole="adjustable" accessibilityLabel="Seek"
    accessibilityValue={{ now: Math.round(fraction * 100), min: 0, max: 100 }}
    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
    onAccessibilityAction={({ nativeEvent }) => jump((target ?? position) +
      (nativeEvent.actionName === 'increment' ? 10 : -10))}
    onLayout={event => {
      setWidth(event.nativeEvent.layout.width);
      track.current?.measureInWindow(x => { left.current = x; });
    }}
    onStartShouldSetResponder={() => width > 0 && duration > 0}
    onResponderGrant={begin} onResponderMove={move}
    onResponderRelease={commit} onResponderTerminationRequest={() => false} onResponderTerminate={cancel}>
    <View pointerEvents="none" style={{ height: active ? 9 : 2.5 }}>
      <View style={styles.remaining} />
      <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
      {active && <View style={[styles.thumb, { left: fraction * (width - 16) }]} />}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  target: { position: 'absolute', bottom: 0, left: '8%', right: '8%', height: 40, justifyContent: 'flex-end' },
  remaining: { ...StyleSheet.absoluteFill, borderRadius: 5, opacity: 0.32, backgroundColor: colors.background },
  fill: { height: '100%', borderRadius: 5, backgroundColor: colors.primary },
  thumb: { position: 'absolute', bottom: 0, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.background },
});
