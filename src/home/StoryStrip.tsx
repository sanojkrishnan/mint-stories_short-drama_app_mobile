import { createThemeStyles } from '../theme/ThemeProvider';
import { useState } from 'react';
import { usePagedList } from '../catalogue/usePagedList';
import { getHomeRow } from '../services/homeRows';
import { ActivityIndicator, Pressable, FlatList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import type { Story } from '../services/home';
import { colors } from '../theme/colors';
import { StoryCard } from './StoryCard';

type Props = { rowId?: string; more?: boolean; stories: Story[]; open: (story: Story) => void; title?: string };

/** Keep horizontal lists keyed to stable drama identifiers. */
function storyKey(story: Story) {
  return story._id;
}

/** Use a snapping carousel for featured stories and free scrolling for titled rows. */
export function StoryStrip({ stories, title, open, rowId, more }: Props) {
  // Fetch only the strip the viewer is browsing.
  function load(page: number, signal: AbortSignal) {
    return getHomeRow(rowId ?? 'new', page, signal);
  }

  const row = usePagedList(load, { items: stories, hasMore: !!rowId && (more ?? stories.length === 20) });
  const items = rowId ? row.items : stories;
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const bannerWidth = width - 40;
  const interval = bannerWidth + 12;

  /** Track the visible banner after a swipe settles. */
  function updatePage(event: NativeSyntheticEvent<NativeScrollEvent>) {
    setPage(Math.max(0, Math.round(event.nativeEvent.contentOffset.x / interval)));
  }

  /** Render just the cards near the visible horizontal viewport. */
  function renderStory({ item, index }: { item: Story; index: number }) {
    return <StoryCard story={item} index={index} open={open} bannerWidth={title ? undefined : bannerWidth} />;
  }

  return (
    <View>
      {title && <Text accessibilityRole="header" style={styles.heading}>{title}</Text>}
      {items.length || more ? (
        <FlatList horizontal showsHorizontalScrollIndicator={false} data={items}
          onEndReached={row.loadMore} onEndReachedThreshold={0.6}
          ListFooterComponent={row.phase === 'loading' ? <ActivityIndicator color={colors.primary} /> :
            row.phase === 'failed' ? <Pressable accessibilityRole="button" onPress={row.retry}>
              <Text style={styles.empty}>Retry</Text>
            </Pressable> : undefined}
          keyExtractor={storyKey} renderItem={renderStory} contentContainerStyle={styles.strip}
          snapToInterval={title ? undefined : interval} decelerationRate={title ? 'normal' : 'fast'}
          onMomentumScrollEnd={title ? undefined : updatePage} />
      ) : <Text style={styles.empty}>No titles here yet.</Text>}
      {!title && stories.length > 1 && (
        <View style={styles.track}>
          <View style={[styles.progress, {
            width: (100 / stories.length) + '%' as `${number}%`,
            left: (100 * Math.min(page, stories.length - 1) / stories.length) + '%' as `${number}%`,
          }]} />
        </View>
      )}
    </View>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  heading: { color: palette.text, fontSize: 21, fontWeight: '800', marginHorizontal: 20, marginBottom: 12 },
  strip: { paddingHorizontal: 20, gap: 12 },
  empty: { paddingHorizontal: 20, fontSize: 15, color: palette.text },
  track: { width: 100, height: 4, backgroundColor: palette.text, alignSelf: 'center', marginTop: 12, borderRadius: 2 },
  progress: { backgroundColor: colors.primary, borderRadius: 2, height: 4 },
}));
