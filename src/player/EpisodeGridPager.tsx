import { PageDots } from '../theme/PageDots';
import { episodeColumns, episodeGridLayout } from './episodeGridLayout';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { Spinner } from '../loading/Spinner';
import type { Episode } from '../services/drama';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';
import { firstInWindow, useEpisodeWindow, windowSize } from './useEpisodeWindow';

type Props = {
  dramaId: string;
  episodes: Episode[];
  current: number;
  total: number;
  renderTile: (number: number, ready: boolean, width: number) => ReactNode;
};

const visibility = { itemVisiblePercentThreshold: 95, minimumViewTime: 60 };

// Let one horizontal swipe change the grid without selecting an episode.
export function EpisodeGridPager({ dramaId, episodes, current, total, renderTile }: Props) {
  const { text } = usePalette();
  const offset = useRef(new Animated.Value(0)).current;
  const trackOffset = useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: { x: offset } } }], { useNativeDriver: true },
  ), [offset]);
  const [width, setWidth] = useState(0);
  const [first, setFirst] = useState(() => firstInWindow(current));
  const { blocks, failed, retry } = useEpisodeWindow(dramaId, first, episodes);
  const pages = useMemo(() => Array.from({ length: Math.ceil(total / windowSize) },
    (_, index) => 1 + index * windowSize), [total]);
  const index = (first - 1) / windowSize;
  const last = Math.min(total, first + windowSize - 1);
  const hint = useRef(new Animated.Value(0)).current;
  const animation = useRef<Animated.CompositeAnimation | null>(null);
  const touched = useRef(false);
  const direction = useRef(first + windowSize <= total ? -1 : 1).current;

  // The hint moves the artwork only, so it cannot issue an episode request.
  useEffect(() => {
    if (pages.length < 2) return;
    let active = true;
    const motion = Animated.sequence([
      Animated.delay(500),
      Animated.timing(hint, { toValue: direction * 24, duration: 230, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(hint, { toValue: 0, duration: 280, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]);
    animation.current = motion;
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (active && !reduced && !touched.current) motion.start();
    });
    return () => { active = false; motion.stop(); };
  }, [hint, direction, pages.length]);

  // Give the viewer immediate control even during the animation delay.
  function stopHint() {
    touched.current = true;
    animation.current?.stop();
    hint.setValue(0);
  }

  // Only load a page once it is actually visible, never for adjacent rendered cells.
  const pageVisible = useRef(({ viewableItems }: { viewableItems: Array<{ item: number }> }) => {
    const page = viewableItems[0]?.item;
    if (page !== undefined) setFirst(page);
  }).current;

  // Keep five equal columns and center the last partial row.
  function renderPage({ item }: { item: number }) {
    const { inset, gap, tileWidth } = episodeGridLayout(width);
    const entries = blocks.get(item);
    const rows = [];
    const end = Math.min(total, item + windowSize - 1);
    for (let start = item; start <= end; start += episodeColumns) {
      const tiles = [];
      for (let number = start; number < start + episodeColumns && number <= end; number++) {
        tiles.push(renderTile(number, !!entries?.some(episode => episode.episodeNumber === number), tileWidth));
      }
      rows.push(<View key={start} style={[styles.row, { columnGap: gap }]}>{tiles}</View>);
    }
    return <View style={{ width, paddingHorizontal: inset, gap: 9,
      minHeight: Math.ceil(Math.min(total, windowSize) / episodeColumns) * 55 - 9 }}>
      {entries ? rows : failed && item === first
        ? <Pressable accessibilityRole="button" style={styles.notice} onPress={retry}>
            <Text style={{ color: text }}>Could not load episodes. Tap to retry.</Text>
          </Pressable>
        : <View style={styles.notice}><Spinner color={colors.primary} /></View>}
    </View>;
  }

  return <View style={{ width: '100%' }} onLayout={event => setWidth(event.nativeEvent.layout.width)} onTouchStart={stopHint}>
    {pages.length > 1 && <View style={styles.indicator}>
      <Text accessibilityLiveRegion="polite" style={{ color: text, fontWeight: '600' }}>
        {first}{'\u2013'}{last} of {total}
      </Text>
      <PageDots count={pages.length} index={index} interval={width} offset={offset} />
    </View>}
    {width > 0 && <Animated.View style={{ transform: [{ translateX: hint }] }}>
      <Animated.FlatList key={width} scrollEventThrottle={16}
        onScroll={trackOffset} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        scrollEnabled={pages.length > 1} directionalLockEnabled nestedScrollEnabled bounces={false}
        data={pages} keyExtractor={String} initialScrollIndex={index} initialNumToRender={1} windowSize={3}
        getItemLayout={(_, position) => ({ length: width, offset: width * position, index: position })}
        onViewableItemsChanged={pageVisible} viewabilityConfig={visibility} renderItem={renderPage} />
    </Animated.View>}
  </View>;
}

const styles = StyleSheet.create({
  indicator: { marginHorizontal: 18, marginBottom: 14, flexDirection: 'row', justifyContent: 'space-between' },
  row: { flexDirection: 'row', justifyContent: 'center' },
  notice: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
