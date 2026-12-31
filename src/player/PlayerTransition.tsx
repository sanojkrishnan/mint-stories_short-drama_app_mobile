import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing } from 'react-native';
import type { PlayerProps } from '../navigation/HomeStack';

const duration = 300;

// Episode changes already have their own pager or series transition.
export function opensPlayer(params?: PlayerProps['route']['params']) {
  return !!params && !params.continued && !params.swipedToSeries && params.pickerSlide === undefined;
}

// Run the entire screen transition on the UI thread after the first layout.
export function PlayerTransition({ animate, children }: {
  animate: boolean;
  children: (entered: boolean) => ReactNode;
}) {
  const navigation = useNavigation();
  const progress = useRef(new Animated.Value(animate ? 0 : 1)).current;
  const started = useRef(false);
  const closing = useRef(false);
  const [entered, setEntered] = useState(!animate);

  useEffect(() => () => progress.stopAnimation(), [progress]);

  // Keep the current frame visible until the native fade finishes.
  usePreventRemove(animate, ({ data }) => {
    if (closing.current) return;
    if (data.action.type !== 'GO_BACK' && data.action.type !== 'POP') {
      navigation.dispatch(data.action);
      return;
    }
    closing.current = true;
    Animated.timing(progress, {
      toValue: 0, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) navigation.dispatch(data.action);
      else closing.current = false;
    });
  });

  // Ignore further layout events as the tab bar and safe area settle.
  function enter() {
    if (started.current || closing.current) return;
    started.current = true;
    Animated.timing(progress, {
      toValue: 1, duration, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !closing.current) setEntered(true);
    });
  }

  if (!animate) return <>{children(true)}</>;
  return (
    <Animated.View onLayout={enter} style={{ flex: 1, opacity: progress,
      transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
      {children(entered)}
    </Animated.View>
  );
}
