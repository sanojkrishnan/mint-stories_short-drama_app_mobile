import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';
import { registerNoticeHost, type ErrorNotice } from './errorNotice';

// Keep the strip above the safe area without intercepting touches outside it.
export function ErrorStrip({ modal = false }: { modal?: boolean }) {
  const { dark } = usePalette();
  const insets = useSafeAreaInsets();
  const [notice, setNotice] = useState<ErrorNotice>();
  const progress = useRef(new Animated.Value(0)).current;
  useLayoutEffect(() => registerNoticeHost(setNotice, modal), [modal]);
  useEffect(() => {
    if (!notice) return;
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: 160, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [notice, progress]);

  if (!notice) return null;
  const tint = dark ? colors.ink : colors.background;
  return <KeyboardAvoidingView pointerEvents="box-none" behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    style={[StyleSheet.absoluteFill, styles.layer, { paddingBottom: insets.bottom + 14 }]}>
    <Animated.View accessibilityLiveRegion="polite" style={[styles.strip, {
      backgroundColor: dark ? colors.background : colors.ink, opacity: progress,
      transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }],
    }]}>
      <Svg width={21} height={21} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={10} fill="none" stroke={tint} strokeWidth={1.8} />
        <Path d="M12 7v6 M12 17v.1" stroke={tint} strokeWidth={2.3} strokeLinecap="round" />
      </Svg>
      <Text accessibilityRole="alert" style={[styles.message, { color: tint }]}>{notice.message}</Text>
      {notice.reload && <Pressable accessibilityRole="button" onPress={notice.reload} style={styles.reload}>
        <View style={[styles.divider, { backgroundColor: tint }]} />
        <Text style={{ color: tint, fontWeight: '800' }}>Reload</Text>
      </Pressable>}
    </Animated.View>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  layer: { justifyContent: 'flex-end', alignItems: 'center', paddingHorizontal: 14, zIndex: 10000 },
  strip: { width: '100%', maxWidth: 520, flexDirection: 'row', alignItems: 'center', gap: 11,
    paddingLeft: 16, paddingRight: 12, minHeight: 54, borderRadius: 16, elevation: 6,
    shadowColor: colors.ink, shadowOpacity: 0.22, shadowRadius: 9, shadowOffset: { width: 0, height: 3 } },
  message: { flex: 1, paddingVertical: 13, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  reload: { flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 12, paddingRight: 4 },
  divider: { width: 1, height: 22, opacity: 0.2 },
});
