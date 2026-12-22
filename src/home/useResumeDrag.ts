import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, PanResponder, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { headerContentHeight } from '../screens/ScreenHeader';

export const cardWidth = 76;
export const cardHeight = 104;

// Remember the chosen edge and height while the viewer changes tabs.
export function useResumeDrag(active: boolean, busy: boolean, footerTop: number) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const left = insets.left + 8;
  const top = insets.top + headerContentHeight;
  const right = Math.max(left, width - insets.right - cardWidth - 8);
  // Use the actual menu boundary. Android window height can exclude system bars.
  const bottom = Math.max(top, footerTop - cardHeight);
  const previousBottom = useRef(bottom);
  const current = useRef({ x: left, y: bottom });
  const position = useRef(new Animated.ValueXY(current.current)).current;
  const [tucked, setTucked] = useState(false);
  const [onRight, setOnRight] = useState(false);

  const controls = useMemo(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let dragging = false;
    let start = current.current;

    // Animate only the horizontal coordinate so the release height never changes.
    function slide(x: number) {
      Animated.timing(position.x, {
        toValue: x, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }).start();
    }

    // Cancel the idle deadline on touch, navigation or checkout.
    function pause() {
      clearTimeout(timer);
    }

    // Keep the full thumbnail visible for three seconds after interaction.
    function arm() {
      pause();
      if (!active || busy || dragging) return;
      timer = setTimeout(() => {
        setTucked(true);
        slide(current.current.x === right ? width + 8 : -cardWidth - 8);
      }, 3000);
    }

    // A tap on the edge handle only reveals the play and close buttons.
    function reveal() {
      setTucked(false);
      slide(current.current.x);
      arm();
    }

    // Clamp movement to the usable screen above the bottom navigation.
    function move(dx: number, dy: number) {
      current.current = {
        x: Math.max(left, Math.min(right, start.x + dx)),
        y: Math.max(top, Math.min(bottom, start.y + dy)),
      };
      position.setValue(current.current);
    }

    // Settle on the closest edge even if the operating system interrupts a drag.
    function settle() {
      dragging = false;
      const nearerRight = current.current.x > (left + right) / 2;
      current.current.x = nearerRight ? right : left;
      setOnRight(nearerRight);
      slide(current.current.x);
      arm();
    }

    const responder = PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, gesture) => !busy && Math.hypot(gesture.dx, gesture.dy) > 6,
      onPanResponderGrant: () => {
        dragging = true;
        pause();
        position.stopAnimation();
        start = current.current;
      },
      onPanResponderMove: (_, gesture) => move(gesture.dx, gesture.dy),
      onPanResponderRelease: (_, gesture) => {
        move(gesture.dx, gesture.dy);
        settle();
      },
      onPanResponderTerminate: settle,
    });
    return { handlers: responder.panHandlers, arm, pause, reveal };
  }, [active, busy, left, right, top, bottom, width, position]);

  // Restore the dock after playback or a change in screen size.
  useLayoutEffect(() => {
    // Follow the footer through initial measurement and layout changes when docked there.
    const atFooter = current.current.y === previousBottom.current;
    previousBottom.current = bottom;
    const y = atFooter ? bottom : Math.max(top, Math.min(bottom, current.current.y));
    current.current = { x: onRight ? right : left, y };
    position.setValue(current.current);
    setTucked(false);
    controls.arm();
    return controls.pause;
  }, [controls, position, left, right, top, bottom]);

  const handle = { top: current.current.y + (cardHeight - 54) / 2,
    ...(onRight ? { right: insets.right } : { left: insets.left }) };
  return { ...controls, tucked, onRight, handle, transform: position.getTranslateTransform() };
}
