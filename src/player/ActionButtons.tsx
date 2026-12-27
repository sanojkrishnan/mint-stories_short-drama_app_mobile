import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { SocialState } from '../services/social';
import { colors } from '../theme/colors';
import { LikeHeart } from './LikeHeart';

const paths = {
  like: 'M12 21.1C10 19.6 2.2 14.2 2.2 8.5A5.4 5.4 0 0 1 12 5.4A5.4 5.4 0 0 1 21.8 8.5C21.8 14.2 14 19.6 12 21.1Z',
  comments: 'M21.5 11.5C21.5 16.6 17.2 20.4 12 20.4C10.7 20.4 9.4 20.2 8.2 19.8L3 21.4L4.4 16.7C3.2 15.2 2.5 13.5 2.5 11.5C2.5 6.5 6.8 2.6 12 2.6S21.5 6.5 21.5 11.5Z',
  favorite: 'M6.8 3H17.2Q19 3 19 4.8V20.2Q19 21.6 17.8 20.8L12 17L6.2 20.8Q5 21.6 5 20.2V4.8Q5 3 6.8 3Z',
  share: 'M2.9 10.1L20.4 3Q21.9 2.4 21.4 4L15.6 21Q15.1 22.2 14.3 21L10.3 14L2.9 11.6Q1.4 10.9 2.9 10.1ZM10.3 14L20.7 3.6',
};
export type EpisodeAction = keyof typeof paths;
type Props = { state?: SocialState; busy: Partial<Record<EpisodeAction, boolean>>; perform: (action: EpisodeAction) => void };

// Keep the winding paths legible against both bright skies and dark scenes.
function ActionIcon({ action, selected }: { action: EpisodeAction; selected?: boolean }) {
  return <Svg width={29} height={29} viewBox="0 0 24 24">
    <Path d={paths[action]} stroke={colors.ink} strokeOpacity={0.55} strokeWidth={3.5}
      strokeLinejoin="round" fill={colors.ink} fillOpacity={0.18} />
    <Path d={paths[action]} stroke={colors.background} strokeWidth={selected ? 1.35 : 1.9}
      strokeLinejoin="round" strokeLinecap="round" fill={selected ? colors.primary : 'none'} />
    {action === 'comments' && [8, 12, 16].map(x =>
      <Circle key={x} cx={x} cy={11.5} r={1.15} fill={colors.background} />)}
  </Svg>;
}

// Keep large totals inside the same touch target.
function formatCount(count: number) {
  if (count < 1000) return String(count);
  const divisor = count >= 1000000 ? 1000000 : 1000;
  return Number((count / divisor).toFixed(1)) + (divisor === 1000 ? 'K' : 'M');
}

// Give each press immediate feedback independently of the server confirmation.
function ActionButton({ action, count, label, selected, disabled, perform, reduced, entrance, reveal, index }: {
  action: EpisodeAction; count?: number; label: string; selected?: boolean; disabled: boolean;
  perform: Props['perform']; reduced: boolean; entrance: Animated.Value; reveal: Animated.Value; index: number;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  // Restore the icon even if the finger slides away.
  function pressScale(toValue: number) {
    if (reduced) return scale.setValue(1);
    Animated.spring(scale, { toValue, stiffness: 440, damping: 26, mass: 0.65,
      useNativeDriver: true, isInteraction: false }).start();
  }

  const progress = entrance.interpolate({ inputRange: [index * 0.12, index * 0.12 + 0.64],
    outputRange: [0, 1], extrapolate: 'clamp' });
  const icon = <ActionIcon action={action} selected={selected} />;
  return <Animated.View style={{ opacity: progress, transform: [
    { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [9, 0] }) },
  ] }}>
    <Pressable accessibilityRole="button" accessibilityLabel={count === undefined ? label : label + ', ' + count}
      accessibilityState={{ disabled, selected, busy: disabled }} disabled={disabled}
      onPressIn={() => pressScale(0.86)} onPressOut={() => pressScale(1)}
      onPress={() => perform(action)} style={styles.button}>
      <Animated.View pointerEvents="none" style={{ transform: [{ scale }] }}>
        {action === 'like'
          ? <LikeHeart selected={selected} reduced={reduced}>{icon}</LikeHeart> : icon}
      </Animated.View>
      <View style={styles.caption}>
        {count === undefined ? <View style={styles.placeholder} /> :
          <Animated.Text style={[styles.count, { opacity: reveal }]}>{formatCount(count)}</Animated.Text>}
      </View>
    </Pressable>
  </Animated.View>;
}

// Use one native entrance timeline for the four controls and a separate fade for real totals.
export function ActionButtons({ state, busy, perform }: Props) {
  const [reduced, setReduced] = useState<boolean>();
  const entrance = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current;
  const ready = !!state;

  // Honor the system setting without registering listeners for every icon.
  useEffect(() => {
    let active = true;
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (active) setReduced(value);
    }).catch(() => { if (active) setReduced(true); });
    return () => { active = false; listener.remove(); };
  }, []);

  // Let the icons arrive before the social request completes.
  useEffect(() => {
    if (reduced === undefined) return;
    if (reduced) return entrance.setValue(1);
    const motion = Animated.timing(entrance, { toValue: 1, duration: 310,
      easing: Easing.linear, useNativeDriver: true, isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [entrance, reduced]);

  // Reveal counts only once, without flashing zeros or replaying on edits.
  useEffect(() => {
    if (!ready || reduced === undefined) return;
    if (reduced) return reveal.setValue(1);
    const motion = Animated.timing(reveal, { toValue: 1, duration: 160,
      easing: Easing.out(Easing.quad), useNativeDriver: true, isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [ready, reduced, reveal]);

  const shared = { perform, reduced: reduced !== false, entrance, reveal };
  return <>
    <ActionButton {...shared} disabled={!ready || !!busy.like} index={0} action="like" label={state?.liked ? 'Unlike' : 'Like'}
      count={state?.likeCount} selected={state?.liked} />
    <ActionButton {...shared} disabled={!ready || !!busy.comments} index={1} action="comments" label="Comments" count={state?.commentCount} />
    <ActionButton {...shared} disabled={!ready || !!busy.favorite} index={2} action="favorite" label={state?.favorite ? 'Remove saved series' : 'Save series'}
      count={state?.saveCount} selected={state?.favorite} />
    <ActionButton {...shared} disabled={!ready || !!busy.share} index={3} action="share" label="Share series, shares in seven days" count={state?.shareCount} />
  </>;
}

const styles = StyleSheet.create({
  button: { minHeight: 60, minWidth: 56, justifyContent: 'center', alignItems: 'center' },
  caption: { marginTop: 3, minHeight: 16, justifyContent: 'center' },
  count: { color: colors.background, textShadowColor: colors.ink, textShadowRadius: 5,
    textShadowOffset: { width: 0, height: 1 }, fontWeight: '700', fontSize: 12, fontVariant: ['tabular-nums'] },
  placeholder: { height: 3, width: 13, borderRadius: 2, backgroundColor: colors.background + '80' },
});
