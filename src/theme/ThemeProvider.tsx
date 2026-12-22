import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, Easing, StatusBar, StyleSheet, useColorScheme, useWindowDimensions, View } from 'react-native';
import { ThemeIcon } from './ThemeIcon';
import { colors } from './colors';

const light = { dark: false, unavailable: colors.unavailableLight, surface: colors.background, text: colors.ink, goldText: colors.coinEdge, goldDetail: colors.ink, panel: colors.background };
const dark = { dark: true, unavailable: colors.unavailableDark, surface: colors.darkSurface, text: colors.background, goldText: colors.coinGold, goldDetail: colors.coinHighlight, panel: colors.ink };
type Palette = typeof light | typeof dark;
type Origin = { x: number; y: number; dark: boolean; width: number; height: number };
type Controls = {
  target: boolean;
  busy: boolean;
  toggle: (x: number, y: number) => void;
};
const PaletteContext = createContext<Palette>(light);
const ToggleContext = createContext<Controls | null>(null);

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
  const root = useRef<ComponentRef<typeof View>>(null);
  const locked = useRef(false);
  const [progress] = useState(() => new Animated.Value(0));
  const active = choice ?? (system === 'dark');
  const palette = active ? dark : light;

  // Reset manual overrides when the device switches appearance.
  useEffect(() => { setChoice(undefined); }, [system]);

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
    const targetDark = origin.dark;
    const fading = active === targetDark;
    const animation = Animated.timing(progress, {
      toValue: fading ? 2 : 1, duration: fading ? 300 : 500,
      easing: Easing.bezier(0.35, 0, 0.35, 1), useNativeDriver: true,
    });
    // Keep the overlay mounted until the final transparent frame.
    function startAnimation() {
      animation.start(({ finished }) => {
        if (!finished) return;
        if (fading) {
          locked.current = false;
          setOrigin(undefined);
        } else {
          setChoice(targetDark);
        }
      });
    }

    // Allow a full frame for the committed theme to paint behind the opaque overlay.
    let frame: number | undefined;
    if (fading) {
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(startAnimation);
      });
    } else {
      startAnimation();
    }
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      animation.stop();
    };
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
      <ToggleContext.Provider value={{ target: origin?.dark ?? active, busy: !!origin, toggle }}>
        <View ref={root} collapsable={false} style={{ flex: 1, backgroundColor: palette.surface }}>
          <StatusBar barStyle={active ? 'light-content' : 'dark-content'} />
          {children}
          {/* Keep the reveal above the floating thumbnail and its elevated Android tab. */}
          {origin && <View collapsable={false} style={[StyleSheet.absoluteFill, { zIndex: 20, elevation: 20 }]}>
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
