import { ErrorStrip } from '../loading/ErrorStrip';
import { SectionBoundary } from '../loading/SectionBoundary';
import { SeriesSummary } from './SeriesSummary';
import { EpisodeGridPager } from './EpisodeGridPager';
import { createThemeStyles } from '../theme/ThemeProvider';
import { useEffect, useRef } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Episode } from '../services/drama';
import { colors } from '../theme/colors';

type Props = {
  seriesTitle?: string;
  featuredCoverUrl?: string;
  coverUrl?: string;
  eligible: number[];
  requiresUnlock: number[];
  total: number;
  dramaId: string;
  episodes: Episode[];
  current: number;
  setVisible: (visible: boolean) => void;
  selectEpisode: (number: number, animate: boolean) => void;
};

// Open an episode grid over the paused player.
export function EpisodePicker({ seriesTitle, featuredCoverUrl, coverUrl, eligible, requiresUnlock, total, dramaId, episodes, current, setVisible, selectEpisode }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();

  const closing = useRef(false);
  const reduced = useRef(false);
  const entrance = useRef(new Animated.Value(0)).current;

  // Move only the sheet while keeping the paused video stationary.
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { reduced.current = value; });
    const motion = Animated.timing(entrance, {
      toValue: 1, duration: 230, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true,
    });
    motion.start();
    return () => motion.stop();
  }, [entrance]);

  // Finish dismissing the sheet before starting a single episode transition.
  function dismiss(number?: number) {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(entrance, {
      toValue: 0, duration: reduced.current ? 0 : 130, easing: Easing.in(Easing.quad), useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      if (number === undefined || number === current) setVisible(false);
      else selectEpisode(number, !reduced.current);
    });
  }

  // Keep native press events separate from episode numbers.
  function close() {
    dismiss();
  }

  // Mark unavailable and locked episodes before selection.
  function renderTile(number: number, ready: boolean, width: number) {
    const selected = number === current;
    const state = !ready ? 'Not ready' : !eligible.includes(number) ? 'Locked' : '';

    const pending = !state && requiresUnlock.includes(number);

    // Select this episode and close the sheet.
    function choose() {
      if (!state) dismiss(number);
    }

    return (
      <Pressable key={number} accessibilityRole="button" disabled={!!state} accessibilityState={{ selected, disabled: !!state }}
        accessibilityLabel={'Episode ' + number + (pending ? ', coins or ad required' : state ? ', ' + state : '')}
        onPress={choose} style={({ pressed }) => [styles.tile, { width }, !!state && styles.disabled,
          pending ? styles.pendingTile : selected && styles.selected, pressed && styles.pressed]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.text, pending ? styles.pendingNumber : selected && styles.light]}>{number}</Text>
        {!!state && <Svg width={12} height={14} viewBox="0 0 12 14">
          <Rect x={1} y={6} width={10} height={7} rx={2} fill={styles.text.color} />
          <Path d="M3 6V4a3 3 0 0 1 6 0v2" stroke={styles.text.color} strokeWidth={1.6} fill="none" />
        </Svg>}
      </Pressable>
    );
  }

  return (
    <Modal visible transparent animationType="none" onRequestClose={close}>
      <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Dismiss drama details" />
      <Animated.View style={[styles.sheet, { opacity: entrance, transform: [{
        translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [56, 0] }),
      }] }]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 18 + insets.bottom }}>
          <SectionBoundary label="series details"><SeriesSummary key={dramaId} dramaId={dramaId} total={total} seriesTitle={seriesTitle}
            featuredCoverUrl={featuredCoverUrl} coverUrl={coverUrl} /></SectionBoundary>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>Episodes</Text>
            <Text style={styles.current}>Current EP. {current}</Text>
          </View>
          <SectionBoundary label="episodes"><EpisodeGridPager dramaId={dramaId} episodes={episodes} current={current} total={total} renderTile={renderTile} /></SectionBoundary>
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel="Close drama details" onPress={close}
          style={styles.close} hitSlop={6}>
          <Svg width={18} height={18} viewBox="0 0 18 18">
            <Path d="M4 4L14 14M14 4L4 14" stroke={colors.background} strokeWidth={2} strokeLinecap="round" />
          </Svg>
        </Pressable>
      </Animated.View>
      <ErrorStrip modal />
    </Modal>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  disabled: { opacity: 0.4 },
  pendingTile: { borderColor: palette.unavailable,
    backgroundColor: palette.unavailable + (palette.dark ? '10' : '30') },
  pendingNumber: { color: palette.unavailable, fontWeight: palette.dark ? '700' : '800' },
  backdrop: { flex: 1, backgroundColor: 'transparent' },
  sheet: { height: '82%', backgroundColor: palette.surface, overflow: 'hidden',
    borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  close: { position: 'absolute', top: 18, right: 18, backgroundColor: colors.playerBlack + '88',
    width: 38, height: 38, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginHorizontal: 18, marginTop: 8, marginBottom: 12 },
  title: { color: palette.text, fontSize: 19, fontWeight: '800', letterSpacing: -0.4 },
  current: { color: palette.text, opacity: 0.75, fontSize: 13, fontWeight: '600' },
  tile: { height: 46, flexShrink: 0, overflow: 'hidden', borderRadius: 12, alignItems: 'center', flexDirection: 'row', gap: 3,
    justifyContent: 'center', backgroundColor: palette.text + '0E', borderWidth: 1, borderColor: 'transparent' },
  selected: { backgroundColor: colors.primary },
  pressed: { opacity: 0.65 },
  text: { flexShrink: 1, color: palette.text, fontWeight: '700' },
  light: { color: colors.background },
}));
