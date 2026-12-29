import type { ComponentRef, ComponentType, ReactElement, RefObject } from 'react';
import { requireOptionalNativeModule } from 'expo';
import { type ViewProps, Platform, Pressable, StyleSheet, UIManager, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';

// Older installed builds keep playback available until the native modules are rebuilt.
const supportsBlur = Platform.OS !== 'web' && !!requireOptionalNativeModule('ExpoBlur')
  && UIManager.hasViewManagerConfig('RNCMaskedView');
const blur = supportsBlur ? require('expo-blur') as typeof import('expo-blur') : undefined;
const Mask = supportsBlur
  ? require('@react-native-masked-view/masked-view').default as ComponentType<ViewProps & { maskElement: ReactElement }>
  : undefined;
export const VideoBlurTarget = blur?.BlurTargetView ?? View;
const triangle = 'M14 20 C14 10 22 6 30 11 L57 27 C65 32 65 40 57 45 L30 61 C22 66 14 62 14 52 Z';

// Apply uniform transparency to the combined blur and tint, including the lower corner.
export function PausedIcon({ paused, target }: { paused: boolean; target: RefObject<ComponentRef<typeof View> | null> }) {
  const { dark } = usePalette();
  if (!paused || !blur || !Mask) return <PlaybackIcon />;
  const { BlurView } = blur;
  return <Mask style={styles.icon} maskElement={
    <Svg width={72} height={72} viewBox="0 0 72 72">
      <Path d={triangle} fill={colors.background} fillOpacity={0.64} />
    </Svg>
  }>
    <BlurView style={StyleSheet.absoluteFill} blurTarget={target} blurMethod="dimezisBlurView"
      tint={dark ? 'dark' : 'light'} intensity={55} />
    <View style={[StyleSheet.absoluteFill, { backgroundColor: dark ? colors.ink : colors.background, opacity: 0.28 }]} />
  </Mask>;
}

// Keep the fallback play icon translucent while preserving reload visibility.
export function PlaybackIcon({ reload = false }: { reload?: boolean }) {
  const tint = usePalette().dark ? colors.ink : colors.background;
  return <Svg width={72} height={72} viewBox="0 0 72 72">
    {reload ? <Path d="M58 28 A24 24 0 1 0 59 44 M58 12 V28 H42"
      stroke={tint} strokeOpacity={0.76} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      : <Path d={triangle} fill={tint} fillOpacity={0.48} />}
  </Svg>;
}

// Leave swipes and surrounding controls available outside the centered icon.
export function ReloadPlayback({ retry }: { retry: () => void }) {
  return <View pointerEvents="box-none" style={styles.center}>
    <Pressable accessibilityRole="button" accessibilityLabel="Reload video" onPress={retry}
      style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}>
      <PlaybackIcon reload />
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  icon: { width: 72, height: 72 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
