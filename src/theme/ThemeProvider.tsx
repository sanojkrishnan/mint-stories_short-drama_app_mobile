import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, StatusBar, StyleSheet, useColorScheme, useWindowDimensions, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { ThemeIcon } from './ThemeIcon';
import { colors } from './colors';

const light = { dark: false, surface: colors.background, text: colors.ink };
const dark = { dark: true, surface: colors.darkSurface, text: colors.background };
type Palette = typeof light | typeof dark;
type Origin = { x: number; y: number; dark: boolean; width: number; height: number };
type Controls = {
  target: boolean;
  busy: boolean;
  automatic: boolean;
  setAutomatic: (enabled: boolean) => void;
  toggle: (x: number, y: number) => void;
};
const PaletteContext = createContext<Palette>(light);
const ToggleContext = createContext<Controls | null>(null);
const key = 'mint.appearance';

// Return the active palette without subscribing to animation frames.
export function usePalette() {
  return useContext(PaletteContext);
}

// Keep toggle icons synchronized across all mounted headers.
export function useThemeControls() {
  const controls = useContext(ToggleContext);
  if (!controls) throw new Error('ThemeProvider is missing.');
  return controls;
}

// Build both sets of styles once and select them without remounting screens.
export function createThemeStyles<T>(build: (palette: Palette) => T) {
  const day = build(light);
  const night = build(dark);
  // Subscribe each component to changes in the committed palette.
  return function useStyles() {
    return usePalette().dark ? night : day;
  };
}

// Cover the farthest corner before committing the new theme.
export function ThemeProvider({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  const system = useColorScheme();
  const [choice, setChoice] = useState<boolean>();
  const [origin, setOrigin] = useState<Origin>();
  const [restored, setRestored] = useState(false);
  const root = useRef<ComponentRef<typeof View>>(null);
  const locked = useRef(false);
  const [progress] = useState(() => new Animated.Value(0));
  const active = choice ?? (system === 'dark');
  const palette = active ? dark : light;

  // Prefer an explicit choice and fall back to the device appearance.
  useEffect(() => {
    let mounted = true;
    // Leave system mode active if device storage is inaccessible.
    async function restore() {
      try {
        const saved = await SecureStore.getItemAsync(key);
        if (mounted && !locked.current && (saved === 'dark' || saved === 'light')) setChoice(saved === 'dark');
      } catch {
        console.warn('Could not restore theme.');
      } finally {
        if (mounted) setRestored(true);
      }
    }
    void restore();
    // Ignore late storage reads.
    return () => { mounted = false; };
  }, []);

  // Persist explicit changes only, so a failed startup read cannot erase a saved choice.
  function saveChoice(next: boolean | undefined) {
    setChoice(next);
    const write = next === undefined
      ? SecureStore.deleteItemAsync(key)
      : SecureStore.setItemAsync(key, next ? 'dark' : 'light');
    void write.catch(() => console.warn('Could not save theme.'));
  }

  // Turn off automatic changes without changing the current appearance.
  function setAutomatic(enabled: boolean) {
    if (!locked.current) saveChoice(enabled ? undefined : active);
  }

  // Prevent overlapping transitions while a reveal is active.
  function toggle(windowX: number, windowY: number) {
    if (locked.current || !root.current) return;
    locked.current = true;
    // Convert both window measurements to the same local coordinate system.
    root.current.measureInWindow((left, top, width, height) => {
      progress.setValue(0);
      setOrigin({ x: windowX - left, y: windowY - top, width, height, dark: !active });
    });
  }

  // Hold full coverage until the new palette has committed.
  useLayoutEffect(() => {
    if (!origin) return;
    const fading = active === origin.dark;
    const animation = Animated.timing(progress, {
      toValue: fading ? 2 : 1, duration: fading ? 150 : 500,
      easing: Easing.bezier(0.35, 0, 0.35, 1), useNativeDriver: true,
    });
    // Persist only completed switches and unlock after the fade.
    animation.start(({ finished }) => {
      if (!finished) return;
      if (fading) {
        locked.current = false;
        setOrigin(undefined);
      } else {
        saveChoice(origin.dark);
      }
    });
    // Cancel pending animation callbacks during teardown.
    return () => animation.stop();
  }, [active, origin, progress]);

  const x = origin?.x ?? 0;
  const y = origin?.y ?? 0;
  // Overshoot the measured root to include system insets and rounded texture edges.
  const radius = 1.15 * Math.hypot(
    Math.max(x, width - x, (origin?.width ?? width) - x),
    Math.max(y, height - y, (origin?.height ?? height) - y),
  );
  const surface = origin?.dark ? dark.surface : light.surface;
  return (
    <PaletteContext.Provider value={palette}>
      <ToggleContext.Provider value={{ target: origin?.dark ?? active, busy: !!origin, automatic: choice === undefined, setAutomatic, toggle }}>
        <View ref={root} collapsable={false} style={{ flex: 1, backgroundColor: palette.surface }}>
          <StatusBar barStyle={active ? 'light-content' : 'dark-content'} />
          {restored && children}
          {origin && <View style={StyleSheet.absoluteFill}>
            <Animated.View renderToHardwareTextureAndroid style={{
              position: 'absolute', width: 256, height: 256, borderRadius: 128, left: x - 128, top: y - 128,
              backgroundColor: surface,
              opacity: progress.interpolate({ inputRange: [0, 0.98, 1, 2], outputRange: [1, 1, 0, 0] }),
              transform: [{ scale: progress.interpolate({
                inputRange: [0, 1, 2], outputRange: [0, radius / 128, radius / 128],
              }) }],
            }} />
            <Animated.View style={[StyleSheet.absoluteFill, {
              backgroundColor: surface,
              opacity: progress.interpolate({ inputRange: [0, 0.92, 0.98, 1, 2], outputRange: [0, 0, 1, 1, 0] }),
            }]} />
            <View style={{ position: 'absolute', left: x - 23, top: y - 23, width: 46, height: 46 }}>
              <ThemeIcon target={origin.dark} entering />
            </View>
          </View>}
        </View>
      </ToggleContext.Provider>
    </PaletteContext.Provider>
  );
}
