import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { MintCoin } from '../theme/MintCoin';
import { colors } from '../theme/colors';
import { createThemeStyles } from '../theme/ThemeProvider';

const COIN = 68;
const FLIP_MS = 1500;
const REST_MS = 350;

// One slow, weighted coin flip with a short rest, all on the native thread.
export function MintCoinLoader({ compact = false, overlay = false, onVideo = false }: { compact?: boolean; overlay?: boolean; onVideo?: boolean }) {
  const styles = useStyles();
  const phase = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let mounted = true;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(phase, {
          toValue: 1,
          duration: FLIP_MS,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.delay(REST_MS),
      ]),
    );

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

  const rotateY = phase.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  if (compact) return <Animated.View accessibilityRole="progressbar" accessibilityLabel="Loading rewards"
    style={{ transform: [{ perspective: 300 }, { rotateY }] }}><MintCoin size={22} /></Animated.View>;
  const lift = phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, -14, 0] });
  const shadowScale = phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.65, 1] });
  const shadowOpacity = phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.22, 0.08, 0.22] });
  const labelOpacity = phase.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.6, 1, 0.6] });

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading rewards"
      style={[styles.center, overlay && styles.overlay]}
    >
      <Animated.View style={{ transform: [{ perspective: 600 }, { translateY: lift }, { rotateY }] }}>
        <MintCoin size={COIN} />
      </Animated.View>
      <Animated.View style={[styles.shadow, { opacity: shadowOpacity, transform: [{ scaleX: shadowScale }] }]} />
      <Animated.Text style={[styles.label, onVideo && { color: colors.coinGold }, { opacity: labelOpacity }]}>Loading rewards</Animated.Text>
    </View>
  );
}

const useStyles = createThemeStyles(palette => StyleSheet.create({
  center: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: palette.surface + 'EB', zIndex: 10 },
  shadow: {
    width: COIN * 0.6,
    height: 8,
    borderRadius: 4,
    marginTop: 18,
    backgroundColor: colors.coinGold,
  },
  label: {
    marginTop: 18,
    color: palette.goldText,
    fontWeight: '600',
    fontSize: 12,
    letterSpacing: 1.6,
    textTransform: 'uppercase',
  },
}));