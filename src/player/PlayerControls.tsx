import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { createControlTimer } from './controlTimer';

type Controls = { drawerActive: boolean; setDrawerActive: (active: boolean) => void; scrubbing: boolean; setScrubbing: (active: boolean) => void; hidden: boolean; timer: ReturnType<typeof createControlTimer>; opacity: Animated.Value };
const Context = createContext<Controls | null>(null);

// Share one transition across the pager, action rail and video surface.
export function usePlayerControls() {
  const controls = useContext(Context);
  if (!controls) throw new Error('Missing player controls provider.');
  return controls;
}

// Fade only the player controls. The VIP shortcut and bottom navigation stay fixed.
export function PlayerControls({ children, continued = false }: { children: ReactNode; continued?: boolean }) {
  const [drawerActive, setDrawerActive] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [hidden, setHidden] = useState(continued);
  const [timer] = useState(() => createControlTimer(setHidden, continued));
  const opacity = useRef(new Animated.Value(continued ? 0 : 1)).current;

  // Reverse smoothly if a tap interrupts a fade.
  useEffect(() => {
    const transition = Animated.timing(opacity, {
      toValue: hidden ? 0 : 1, duration: hidden ? 230 : 160, easing: Easing.out(Easing.quad), useNativeDriver: true,
    });
    transition.start();
    return () => transition.stop();
  }, [hidden, opacity]);

  return <Context.Provider value={{ hidden, timer, opacity, drawerActive, setDrawerActive, scrubbing, setScrubbing }}>{children}</Context.Provider>;
}

// Keep fading buttons out of the touch and accessibility trees when hidden.
export function ControlLayer({ children }: { children: ReactNode }) {
  const { hidden, opacity } = usePlayerControls();
  return <Animated.View pointerEvents={hidden ? 'none' : 'box-none'} accessibilityElementsHidden={hidden}
    importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
    style={[StyleSheet.absoluteFill, { opacity }]}>{children}</Animated.View>;
}
