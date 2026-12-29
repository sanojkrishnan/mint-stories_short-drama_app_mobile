import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, PanResponder, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { createThemeStyles } from '../theme/ThemeProvider';
import { OfferDrawer } from './OfferDrawerHost';
import { MintCoin } from '../theme/MintCoin';
import { atOfferTop, shouldCaptureDrawer, shouldExpand } from './unlockGesture';
import { usePlayerControls } from './PlayerControls';

// Keep the handle visible while the offers slide below the player's lower edge.
export function UnlockOptions({ children, busy, open, setOpen }: {
  children: ReactNode; busy: boolean; open: boolean; setOpen: (visible: boolean) => void;
}) {
  const styles = useStyles();
  const { drawerActive, setDrawerActive } = usePlayerControls();
  const [height, setHeight] = useState(0);
  const [header, setHeader] = useState(0);
  const travel = Math.max(0, height - header);
  const progress = useRef(new Animated.Value(0)).current;
  const origin = useRef(0);
  const scrolling = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const startOffset = useRef(0);
  const touchStart = useRef({ x: 0, y: 0 });
  const hintAnimation = useRef<Animated.CompositeAnimation | null>(null);
  const dragging = useRef(false);
  const [reduced, setReduced] = useState(true);

  // Respect changes in motion preference without interrupting the user's drag.
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (mounted) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      mounted = false;
      subscription.remove();
      progress.stopAnimation();
      setDrawerActive(false);
    };
  }, [progress, setDrawerActive]);

  // Release the pager only once the drawer is back at the bottom.
  const settle = useMemo(() => (expanded: boolean) => {
    if (expanded) {
      setDrawerActive(true);
    }
    Animated.timing(progress, {
      toValue: expanded ? 1 : 0, duration: expanded ? 200 : 180,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished || expanded || dragging.current) return;
      offset.current = 0;
      scrolling.current?.scrollTo({ y: 0, animated: false });
      setDrawerActive(false);
    });
  }, [progress, setDrawerActive]);

  useLayoutEffect(() => { settle(open); }, [open, settle]);

  // Lift the collapsed edge twice, then leave it still until it reappears.
  useEffect(() => {
    if (!travel || !header || open || reduced || busy || drawerActive) return;
    const lift = Math.min(22 / travel, 0.15);
    const hint = Animated.sequence([
      Animated.delay(220),
      Animated.loop(Animated.sequence([
        Animated.timing(progress, { toValue: lift, duration: 200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(progress, { toValue: 0, duration: 220, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.delay(80),
      ]), { iterations: 2 }),
    ]);
    hintAnimation.current = hint;
    hint.start();
    return () => {
      if (hintAnimation.current !== hint) return;
      hint.stop();
      hintAnimation.current = null;
      progress.setValue(0);
    };
  }, [progress, travel, header, open, reduced, busy, drawerActive]);

  // Native scrolling may take ownership before the JS responder sees a downward pull.
  function closeFromTop() {
    if (open && !busy && !dragging.current && atOfferTop(startOffset.current)) setOpen(false);
  }

  // Reserve the handle for dragging and let the list own ordinary browsing.
  const handle = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponderCapture: () => {
      startOffset.current = offset.current;
      return false;
    },
    onStartShouldSetPanResponder: () => !open && !busy && travel > 0,
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      !busy && travel > 0 && shouldCaptureDrawer(dx, dy, startOffset.current),
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      dragging.current = true;
      hintAnimation.current?.stop();
      hintAnimation.current = null;
      setDrawerActive(true);
      origin.current = open ? 1 : 0;
      progress.stopAnimation(value => { if (dragging.current) origin.current = value; });
    },
    onPanResponderMove: (_, { dy }) => {
      progress.setValue(Math.min(1, Math.max(0, origin.current - dy / travel)));
    },
    onPanResponderRelease: (_, { dy, vy }) => {
      dragging.current = false;
      const expanded = shouldExpand(open, dy, vy, travel);
      if (expanded === open) settle(open);
      else setOpen(expanded);
    },
    onPanResponderTerminate: () => {
      dragging.current = false;
      settle(open);
    },
  }), [busy, open, progress, setOpen, setDrawerActive, settle, travel]);

  // Keep the same handle geometry in the episode and the isolated purchase layer.
  const grip = (
    <View style={styles.handle} onTouchStart={() => { startOffset.current = 0; }}
      onLayout={event => setHeader(event.nativeEvent.layout.height)}
      accessible accessibilityRole="adjustable" accessibilityLabel="Buy Mint Coins or get a VIP pass"
      accessibilityState={{ expanded: open, disabled: busy }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={event => { if (!busy) setOpen(event.nativeEvent.actionName === 'increment'); }}>
      <View style={styles.grip} />
      <View style={styles.row}>
        <MintCoin size={24} />
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.title}>Buy Mint Coins &amp; VIP Pass</Text>
      </View>
    </View>
  );
  const visible = open || drawerActive;
  // The collapsed grip is visible at the bottom even before the list reports its height.
  const gripPosition = useMemo(() => ({
    transform: [{ translateY: progress.interpolate({
      inputRange: [0, 1], outputRange: [0, -travel], extrapolate: 'clamp',
    }) }],
  }), [progress, travel]);
  const position = useMemo(() => ({
    transform: [{ translateY: progress.interpolate({
      inputRange: [0, 1], outputRange: [travel, 0], extrapolate: 'clamp',
    }) }],
  }), [progress, travel]);

  return <>
    <Animated.View {...handle.panHandlers} style={[styles.collapsed, gripPosition]}
      pointerEvents={open ? 'none' : 'auto'} accessibilityElementsHidden={visible}
      importantForAccessibility={visible ? 'no-hide-descendants' : 'auto'}>
      {grip}
    </Animated.View>
    <OfferDrawer>
      <Animated.View {...handle.panHandlers} onLayout={event => setHeight(event.nativeEvent.layout.height)}
        pointerEvents={visible ? 'auto' : 'none'} accessibilityElementsHidden={!visible}
        importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
        style={[styles.panel, position, { opacity: visible ? 1 : 0 }]}>
        {grip}
        <ScrollView ref={scrolling} style={{ flex: 1 }} scrollEnabled={open}
          onTouchStart={({ nativeEvent }) => {
            startOffset.current = offset.current;
            touchStart.current = { x: nativeEvent.pageX, y: nativeEvent.pageY };
          }}
          onTouchEnd={({ nativeEvent }) => {
            const dx = nativeEvent.pageX - touchStart.current.x;
            const dy = nativeEvent.pageY - touchStart.current.y;
            if (dy >= 24 && shouldCaptureDrawer(dx, dy, startOffset.current)) closeFromTop();
          }}
          bounces={Platform.OS === 'ios'} alwaysBounceVertical
          onScrollEndDrag={event => {
            if (event.nativeEvent.contentOffset.y <= -24) closeFromTop();
          }}
          overScrollMode="never" scrollEventThrottle={16}
          onScroll={event => {
            offset.current = event.nativeEvent.contentOffset.y;
            // Once the list starts moving, keep this swipe with it through deceleration.
            if (!atOfferTop(offset.current)) startOffset.current = offset.current;
          }}
          pointerEvents={open ? 'auto' : 'none'}
          accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
          contentContainerStyle={styles.content}>{children}</ScrollView>
      </Animated.View>
    </OfferDrawer>
  </>;
}

const useStyles = createThemeStyles(palette => StyleSheet.create({
  collapsed: { position: 'absolute', bottom: -24, paddingBottom: 24, left: 0, right: 0,
    backgroundColor: palette.panel, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  panel: { position: 'absolute', bottom: 0, left: 0, right: 0, height: '82%',
    backgroundColor: palette.panel, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  handle: { alignItems: 'center', paddingBottom: 16 },
  grip: { width: 46, height: 4, borderRadius: 2, backgroundColor: palette.text + '80', marginVertical: 12 },
  row: { paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flexShrink: 1, fontSize: 17, color: palette.text, fontWeight: '700', textAlign: 'center' },
  content: { padding: 16, paddingTop: 4, gap: 16 },
}));


