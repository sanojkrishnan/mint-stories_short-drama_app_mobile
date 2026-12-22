import { PageDots } from '../theme/PageDots';
import { Spinner } from '../loading/Spinner';
import { createThemeStyles } from '../theme/ThemeProvider';
import { useNavigation } from '@react-navigation/native';
import { storyPages } from './storyPages';
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePagedList } from '../catalogue/usePagedList';
import { getHomeRow } from '../services/homeRows';
import { Animated, AppState, Pressable, FlatList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import type { Story } from '../services/home';
import { colors } from '../theme/colors';
import { StoryCard } from './StoryCard';

type Props = { rowId?: string; stories: Story[]; open: (story: Story) => void; title?: string };

/** Keep horizontal lists keyed to stable drama identifiers. */
function storyKey(page: Story[]) {
  return page[0]._id;
}

/** Use a snapping carousel for featured stories and paged grids for titled sections. */
export function StoryStrip({ stories, title, open, rowId }: Props) {
  // Fetch only the strip the viewer is browsing.
  function load(page: number, signal: AbortSignal) {
    return getHomeRow(rowId ?? 'new', page, signal);
  }

  const row = usePagedList(load, { items: stories, hasMore: !!rowId && stories.length === 20 });
  const items = rowId ? row.items : stories;
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const offset = useRef(new Animated.Value(0)).current;
  const trackOffset = useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: { x: offset } } }], { useNativeDriver: true },
  ), [offset]);
  const [page, setPage] = useState(0);
  const list = useRef<FlatList<Story[]>>(null);
  const navigation = useNavigation();
  const scrolled = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [measuredWidth, setMeasuredWidth] = useState(width);
  const columns = 3;
  const capacity = title ? columns * 4 : 1;
  const pages = useMemo(() => storyPages(items, capacity), [items, capacity]);
  const pageWidth = measuredWidth - 32;
  const interval = pageWidth + 8;
  const tileWidth = (pageWidth - (columns - 1) * 6) / columns;

  // Advance only the featured strip while the viewer is on Home.
  useEffect(() => {
    if (title || dragging || items.length < 2) return;
    const timer = setInterval(() => {
      if (!navigation.isFocused() || AppState.currentState !== 'active') return;
      const next = (page + 1) % items.length;
      list.current?.scrollToOffset({ offset: next * interval, animated: next !== 0 });
      setPage(next);
    }, 3000);
    return () => clearInterval(timer);
  }, [navigation, dragging, title, items.length, interval, page]);

  /** Track the visible banner after a swipe settles. */
  function updatePage(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPage(Math.min(items.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / interval))));
  }

  /** Render just the cards near the visible horizontal viewport. */
  function renderStory({ item, index }: { item: Story[]; index: number }) {
    if (!title) return <StoryCard story={item[0]} index={index} open={open} bannerWidth={pageWidth} />;
    return <View style={[styles.grid, { width: pageWidth }]}>
      {item.map((story, position) => (
        <StoryCard key={story._id} story={story} index={index * capacity + position}
          open={open} tileWidth={tileWidth} />
      ))}
    </View>;
  }

  return (
    <View onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)}>
      {title && <Text accessibilityRole="header" style={styles.heading}>{title}</Text>}
      {items.length ? (
        <Animated.FlatList ref={list} horizontal scrollEventThrottle={16}
          onScroll={title ? undefined : trackOffset}
          onTouchStart={title ? undefined : () => setDragging(true)}
          onTouchEnd={title ? undefined : () => setDragging(false)}
          onTouchCancel={title ? undefined : () => setDragging(false)}
          showsHorizontalScrollIndicator={false} data={pages} initialNumToRender={2} windowSize={3}
          onScrollBeginDrag={() => { scrolled.current = true; }}
          onEndReached={() => {
            if (!scrolled.current) return;
            scrolled.current = false;
            row.loadMore();
          }} onEndReachedThreshold={0.6}
          ListFooterComponent={row.phase === 'loading' ? <Spinner color={colors.primary} /> :
            row.phase === 'failed' ? <Pressable accessibilityRole="button" onPress={row.retry}>
              <Text style={styles.empty}>Retry</Text>
            </Pressable> : undefined}
          keyExtractor={storyKey} renderItem={renderStory} contentContainerStyle={styles.strip}
          snapToInterval={interval} disableIntervalMomentum={!!title} decelerationRate="fast"
          onMomentumScrollEnd={title ? undefined : updatePage} />
      ) : <Text style={styles.empty}>No titles here yet.</Text>}
      {!title && items.length > 1 && (
        <View style={styles.track}>
          <PageDots count={pages.length} index={page} interval={interval} offset={offset} />
        </View>
      )}
    </View>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  heading: { color: palette.text, fontSize: 21, fontWeight: '800', marginHorizontal: 16, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, rowGap: 12, alignContent: 'flex-start' },
  strip: { paddingHorizontal: 16, gap: 8 },
  empty: { paddingHorizontal: 20, fontSize: 15, color: palette.text },
  track: { marginTop: 10 },
}));
