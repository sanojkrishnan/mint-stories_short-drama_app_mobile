import { useErrorAlert } from '../loading/useErrorAlert';
import { Spinner } from '../loading/Spinner';
import { createThemeStyles } from '../theme/ThemeProvider';
import { usePagedList } from '../catalogue/usePagedList';
import { useEffect, useState } from 'react';
import axios from 'axios';
import { Pressable, FlatList, StyleSheet, Text, View } from 'react-native';
import type { DramaProps } from '../navigation/HomeStack';
import { getDramaDetail, getEpisodePage, type DramaDetail, type Episode } from '../services/drama';
import { colors } from '../theme/colors';
import { DramaSummary } from './DramaSummary';

/** Fetch the selected drama and discard work when the user goes back. */
export function DramaScreen({ route, navigation }: DramaProps) {
  const styles = useStyles();
  const { dramaId } = route.params;
  const [detail, setDetail] = useState<DramaDetail>();
  const [error, setError] = useState<'missing' | 'failed'>();
  useErrorAlert(error === 'missing' ? 'This series is no longer available.' : error === 'failed' && 'Could not load this series.', error === 'failed' ? () => setAttempt(value => value + 1) : undefined);
  const [attempt, setAttempt] = useState(0);

  // Reload the complete detail model when the selection or retry count changes.
  useEffect(() => {
    const controller = new AbortController();
    setDetail(undefined);
    setError(undefined);

    /** Distinguish an unpublished title from a temporary API failure. */
    async function load() {
      try {
        const result = await getDramaDetail(dramaId, controller.signal);
        if (!controller.signal.aborted) setDetail(result);
      } catch (failure) {
        if (controller.signal.aborted) return;
        const missing = axios.isAxiosError(failure) && failure.response?.data?.code === 'DRAMA_NOT_FOUND';
        setError(missing ? 'missing' : 'failed');
        controller.abort();
      }
    }

    void load();
    // Cancel outstanding profile and episode requests on navigation.
    return () => controller.abort();
  }, [dramaId, attempt]);

  // Pass only the initial catalogue prefix and selected episode to the player.
  function play(episode: Episode) {
    if (!detail?.eligible.includes(episode.episodeNumber)) return;
    navigation.navigate('Player', {
      dramaId, eligible: detail.eligible, requiresUnlock: detail.requiresUnlock, seriesTitle: detail.drama.title, featuredCoverUrl: detail.drama.featuredCoverUrl, episodes: detail.episodes, coverUrl: detail.drama.coverUrl, synopsis: detail.drama.synopsis,
      total: detail.lastReady, episodeNumber: episode.episodeNumber,
      positionSeconds: detail.current?._id === episode._id ? detail.positionSeconds : 0,
    });
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text accessibilityRole="alert" style={styles.heading}>
          {error === 'missing' ? 'Drama not found' : 'Couldn’t load this drama.'}
        </Text>
        <Pressable accessibilityRole="button" style={styles.primary}
          // Start a new set of requests.
          onPress={() => setAttempt(attempt + 1)}>
          <Text style={styles.light}>Retry</Text>
        </Pressable>
      </View>
    );
  }
  if (!detail) return <Spinner style={styles.center} color={colors.primary} accessibilityLabel="Loading drama" />;

  return <EpisodeList detail={detail} play={play} />;
}

// Virtualize the episode grid and request the next page as the viewer scrolls.
function EpisodeList({ detail, play }: { detail: DramaDetail; play: (episode: Episode) => void }) {
  const styles = useStyles();
  const start = detail.current ?? detail.episodes.find(item => detail.eligible.includes(item.episodeNumber));

  // Continue the same ordered catalogue snapshot.
  function load(page: number, signal: AbortSignal) {
    return getEpisodePage(detail.drama._id, page, signal);
  }

  const list = usePagedList(load, { items: detail.episodes, hasMore: detail.hasMore });

  // Preserve identity when subsequent pages overlap.
  function episodeKey(episode: Episode) {
    return episode._id;
  }

  // Render the selected episode and its access state.
  function renderEpisode({ item }: { item: Episode }) {
    const locked = !detail.eligible.includes(item.episodeNumber);
    const pending = !locked && detail.requiresUnlock.includes(item.episodeNumber);
    const selected = detail.current?._id === item._id;
    // Open the chosen episode.
    function choose() {
      play(item);
    }
    return (
      <Pressable accessibilityRole="button" disabled={locked} accessibilityState={{ selected, disabled: locked }} onPress={choose}
        accessibilityLabel={'Episode ' + item.episodeNumber + (locked ? ', locked' : pending ? ', coins or ad required' : '')}
        style={[styles.tile, locked && styles.locked, pending ? styles.pendingTile : selected && styles.selected]}>
        <Text style={[styles.number, pending ? styles.pendingNumber : selected && styles.light]}>{item.episodeNumber}</Text>
        {locked && <Text style={styles.lockLabel}>Locked</Text>}
      </Pressable>
    );
  }

  return (
    <>
      <FlatList data={list.items} numColumns={4} renderItem={renderEpisode} keyExtractor={episodeKey}
        contentContainerStyle={styles.content} columnWrapperStyle={styles.grid}
        onEndReached={list.loadMore} onEndReachedThreshold={0.5}
        ListHeaderComponent={<View style={styles.header}>
          <DramaSummary detail={detail} />
          {start && (
            <Pressable accessibilityRole="button" style={styles.primary}
              // Resume saved progress or start at the first available episode.
              onPress={() => play(start)}>
              <Text style={styles.light}>
                {detail.current ? 'Continue ? Episode ' + start.episodeNumber : 'Play'}
              </Text>
            </Pressable>
          )}
          <Text style={styles.heading} accessibilityRole="header">Episodes</Text>
        </View>}
        ListEmptyComponent={<Text style={styles.number}>No episodes available yet.</Text>}
        ListFooterComponent={list.phase === 'loading' ? <Spinner color={colors.primary} /> :
          list.phase === 'failed' ? <Pressable accessibilityRole="button" onPress={list.retry}>
            <Text style={styles.number}>Could not load episodes. Retry</Text>
          </Pressable> : undefined} />
    </>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 20 },
  content: { padding: 20, gap: 20, paddingBottom: 40 },
  heading: { color: palette.text, fontWeight: '800', fontSize: 21 },
  primary: { borderRadius: 18, paddingVertical: 16, paddingHorizontal: 30,
    backgroundColor: colors.primary, alignItems: 'center' },
  light: { color: colors.background, fontWeight: '700', fontSize: 16 },
  header: { gap: 20 },
  grid: { gap: 10 },
  tile: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3,
    flex: 1, maxWidth: '24%', minHeight: 48, padding: 6, borderWidth: 1, borderColor: colors.primary, borderRadius: 12 },
  locked: { opacity: 0.55, flexDirection: 'column', borderColor: palette.text },
  pendingTile: { borderColor: palette.unavailable, borderWidth: palette.dark ? 1 : 2,
    backgroundColor: palette.unavailable + (palette.dark ? '10' : '30') },
  pendingNumber: { color: palette.unavailable, fontWeight: palette.dark ? '700' : '800' },
  lockLabel: { color: palette.text, fontSize: 11 },
  selected: { backgroundColor: colors.primary },
  number: { color: palette.text, fontSize: 16, fontWeight: '600' },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  sheet: { backgroundColor: palette.surface, padding: 24, paddingBottom: 42, gap: 18,
    borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderColor: colors.primary },
}));
