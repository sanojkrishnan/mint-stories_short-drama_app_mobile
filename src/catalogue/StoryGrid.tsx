import { StoryPlaceholder } from '../loading/StoryPlaceholder';
import { useErrorAlert } from '../loading/useErrorAlert';
import { StorySkeletonRows } from '../loading/HomeSkeleton';
import { createThemeStyles } from '../theme/ThemeProvider';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { StoryCard } from '../home/StoryCard';
import type { Story } from '../services/home';
import type { LoadStories } from '../services/catalogue';
import { colors } from '../theme/colors';

type Props = {
  load: LoadStories;
  open: (story: Story) => void;
  empty: string;
  onRefresh?: () => void;
  renderAction?: (story: Story, remove: () => void) => ReactNode;
};

// Keep one active request per grid and preserve visible rows on a failed next page.
export function StoryGrid({ load, open, empty, onRefresh, renderAction }: Props) {
  const styles = useStyles();
  const [stories, setStories] = useState<Story[]>([]);
  const [phase, setPhase] = useState<'loading' | 'refresh' | 'more' | 'failed' | 'idle'>('loading');
  useErrorAlert(phase === 'failed' && 'Could not load series. Please try again.', retry);
  const request = useRef<AbortController | null>(null);
  const nextPage = useRef(1);
  const dragged = useRef(false);
  const failedPage = useRef(0);

  // Ignore canceled results and merge overlapping pages by drama ID.
  async function fetchPage(page: number, refresh = false) {
    if (refresh) request.current?.abort();
    else if (request.current || !page) return;
    const controller = new AbortController();
    request.current = controller;
    failedPage.current = 0;
    setPhase(refresh ? 'refresh' : page === 1 ? 'loading' : 'more');
    try {
      const result = await load(page, controller.signal);
      if (controller.signal.aborted) return;
      nextPage.current = page < result.pages ? page + 1 : 0;
      // Replace the list on refresh and retain server order when appending.
      setStories((previous) => {
        const unique = new Map<string, Story>();
        if (page > 1) for (const story of previous) unique.set(story._id, story);
        for (const story of result.items) unique.set(story._id, story);
        return [...unique.values()];
      });
      setPhase('idle');
    } catch {
      if (controller.signal.aborted) return;
      failedPage.current = page;
      setPhase('failed');
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  // Each filter or search term mounts a separately keyed grid.
  useEffect(() => {
    void fetchPage(1);
    // Cancel work before replacing a grid or closing the screen.
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, []);

  // Refresh the filter source alongside the current first page.
  function refresh() {
    dragged.current = false;
    onRefresh?.();
    void fetchPage(1, true);
  }

  // Stop on a failed page until the viewer explicitly retries it.
  function loadMore() {
    if (!failedPage.current) void fetchPage(nextPage.current);
  }

  // Retry the exact page that failed.
  function retry() {
    void fetchPage(failedPage.current);
  }

  // Fetch another page only after an actual scroll, never on layout or tab changes.
  function reachEnd() {
    if (!dragged.current) return;
    dragged.current = false;
    loadMore();
  }

  // Reuse the Home cover design at one quarter of the row width.
  function renderStory({ item, index }: { item: Story; index: number }) {
    // A deletion shifts the next server page. Overlap one page on the next explicit scroll.
    function remove() {
      setStories(previous => previous.filter(story => story._id !== item._id));
      if (nextPage.current > 1) nextPage.current--;
    }
    return (
      <View style={styles.cell}>
        <StoryCard story={item} index={index} open={open} fillWidth />
        {renderAction?.(item, remove)}
      </View>
    );
  }

  // Keep cells stable across refreshes.
  function storyKey(story: Story) {
    return story._id;
  }

  // Show one status below existing results or in place of the initial grid.
  function status() {
    if (phase === 'failed') {
      return (
        <View style={styles.notice}>
      <StoryPlaceholder />
          <Text style={styles.message} accessibilityRole="alert">Could not load stories.</Text>
          <Pressable onPress={retry} accessibilityRole="button" style={styles.retry}>
            <Text style={styles.action}>Retry</Text>
          </Pressable>
        </View>
      );
    }
    if (phase === 'loading' || phase === 'more') {
      return <View style={{ paddingHorizontal: 3, paddingVertical: 6 }}>
        <StorySkeletonRows rows={phase === 'loading' ? 4 : 1} />
      </View>;
    }
    if (phase === 'idle' && nextPage.current) {
      return (
        <Pressable accessibilityRole="button" style={styles.notice} onPress={loadMore}>
          <Text style={styles.message}>Load more</Text>
        </Pressable>
      );
    }
    if (!stories.length && phase === 'idle') return <Text style={[styles.notice, styles.message]}>{empty}</Text>;
    return undefined;
  }

  return (
    <FlatList data={stories} numColumns={3} renderItem={renderStory} keyExtractor={storyKey}
      contentContainerStyle={styles.grid} keyboardShouldPersistTaps="handled"
      onScrollBeginDrag={() => { dragged.current = true; }} onEndReached={reachEnd} onEndReachedThreshold={0.4} ListFooterComponent={status()}
      refreshControl={<RefreshControl refreshing={phase === 'refresh'} onRefresh={refresh}
        colors={[colors.primary]} tintColor={colors.primary} />} />
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  grid: { paddingHorizontal: 13, paddingBottom: 28, flexGrow: 1 },
  cell: { width: '33.333333%', paddingHorizontal: 3, paddingVertical: 6 },
  notice: { alignItems: 'center', padding: 28, gap: 16 },
  message: { textAlign: 'center', fontSize: 16, color: palette.text },
  retry: { backgroundColor: colors.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 },
  action: { color: colors.background, fontWeight: '700' },
}));
