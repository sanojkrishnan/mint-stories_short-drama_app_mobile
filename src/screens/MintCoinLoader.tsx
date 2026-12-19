import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { MintCoin } from '../theme/MintCoin';
import { colors } from '../theme/colors';

// Rotate the existing Mint Coin on the native thread while wallet operations run.
export function MintCoinLoader({ overlay = false }: { overlay?: boolean }) {
  const phase = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let mounted = true;
    const loop = Animated.loop(Animated.timing(phase, {
      toValue: 1, duration: 1250, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    // Keep the coin visible without movement when requested by the device.
    function applyMotion(reduce: boolean) {
      if (!mounted) return;
      if (reduce) {
        loop.stop();
        phase.setValue(0);
      } else loop.start();
    }
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', applyMotion);
    void AccessibilityInfo.isReduceMotionEnabled().then(applyMotion);
    return () => { mounted = false; loop.stop(); listener.remove(); };
  }, [phase]);

  return <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading rewards"
    style={[styles.center, overlay && styles.overlay]}>
    <Animated.View style={{ transform: [{ perspective: 500 },
      { rotateY: phase.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
      { scale: phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.12, 1] }) }] }}>
      <MintCoin size={68} />
    </Animated.View>
    <Text style={styles.label}>Loading rewards...</Text>
  </View>;
}

const styles = StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: colors.darkSurface + 'EB', zIndex: 10 },
  label: { color: colors.coinGold, fontWeight: '800', fontSize: 16 },
});
