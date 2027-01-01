import { useErrorAlert } from '../loading/useErrorAlert';
import { ReloadPlayback } from './PlaybackIcon';
import { useEpisodePaging } from './useEpisodePaging';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SeriesTarget } from './useNextSeries';
import { SeriesPreview } from './SeriesPreview';
import { useEpisodeWindow } from './useEpisodeWindow';
import { VideoLoader } from '../loading/VideoLoader';
import { Pressable, FlatList, StyleSheet, Text, View } from 'react-native';
import { getEpisodeAccess, type Episode } from '../services/drama';
import { colors } from '../theme/colors';
import { ControlLayer, usePlayerControls } from './PlayerControls';
import { PlayerHeader } from './PlayerHeader';
import { EpisodePoster } from './EpisodePoster';
import { EpisodePicker } from './EpisodePicker';
import { EpisodeSelection, type Selection } from './EpisodeSelection';

type Props = {
  eligible: number[];
  requiresUnlock: number[];
  title?: string;
  continued?: boolean;
  featuredCoverUrl?: string;
  coverUrl?: string;
  dramaId: string;
  episodes: Episode[];
  total: number;
  initialNumber: number;
  back: () => void;
  renderPlayer: (episode: Episode, next: () => void, suspended: boolean, openEpisodes: () => void, options: { publish: (target?: SeriesTarget) => void; onStarted: () => void; automatic: boolean }) => ReactNode;
};

// Give every episode number a page, including gaps in the ready catalogue.
export function EpisodePager({ continued, eligible, requiresUnlock, coverUrl, featuredCoverUrl, title, dramaId, episodes, total, initialNumber, back, renderPlayer }: Props) {
  const { timer, scrubbing, drawerActive } = usePlayerControls();
  const [accessState, setAccessState] = useState<'idle' | 'loading' | 'failed'>('idle');
  useErrorAlert(accessState === 'failed' && 'Could not check episode access. Please try again.');
  const [following, setFollowing] = useState<SeriesTarget>();
  const [current, setCurrent] = useState(initialNumber);
  const [picking, setPicking] = useState(false);
  const [selection, setSelection] = useState<Selection>();

  const [unpaid, setUnpaid] = useState(requiresUnlock);
  const [numbers, setNumbers] = useState(eligible);
  const [pending, setPending] = useState<number>();
  const request = useRef<AbortController | null>(null);

  const active = useRef(true);
  // Cancel outstanding reads when this series leaves the player.
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; request.current?.abort(); };
  }, []);

  // Make a newly unlocked page swipeable before the current episode ends.
  function refreshAfterStart() {
    if (active.current && (unpaid.includes(current) || (current < count && !numbers.includes(current + 1)))) void refreshAccess();
  }

  // Wait for the latest server confirmation before adding another page.
  async function refreshAccess(advance = false) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setAccessState(advance || accessState === 'failed' ? 'loading' : 'idle');
    try {
      const { eligible: next, requiresUnlock: pendingPayments } = await getEpisodeAccess(dramaId, controller.signal);
      if (controller.signal.aborted) return;
      setAccessState('idle');
      if (advance && (!next.includes(current) || !next.includes(current + 1))) {
        timer.stop();
        setAccessState('failed');
      }
      if (!next.includes(current)) return;
      setUnpaid(pendingPayments);
      setNumbers(next.filter(number => number <= count));
      if (advance && next.includes(current + 1)) setPending(current + 1);
    } catch {
      if (!controller.signal.aborted) {
        timer.stop();
        setAccessState('failed');
      }
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  // Open the details sheet from the player header.
  function openEpisodes() {
    setPicking(true);
  }

  const { available, failed, loading, retry } = useEpisodeWindow(dramaId, current, episodes, total);
  const count = Math.max(total, initialNumber, episodes.at(-1)?.episodeNumber ?? 0);
  const { list, height, measure, contentReady, layout, settle, observeSlide, beginDrag,
    advanceToSeries, move, sliding, automaticTarget } = useEpisodePaging({
    numbers, current, count, following,
    select: number => { setAccessState('idle'); setCurrent(number); },
    interrupt: () => { setSelection(undefined); setPending(undefined); },
  });
  const missing = !available.has(current) && (!loading || failed);

  // Never leave navigation hidden when fetching the next page fails.
  useEffect(() => {
    if (missing) timer.stop();
  }, [missing, timer]);

  // Use native paging for autoplay and a single directional slide for picker jumps.
  function selectEpisode(number: number, automatic = false, animate = false) {
    const index = numbers.indexOf(number);
    if (index < 0) return;
    request.current?.abort();
    setAccessState('idle');
    setPicking(false);
    if (number === current) return;
    setSelection(animate ? { from: current, to: number, thumbnail: available.get(current)?.thumbnailUrl } : undefined);
    move(number, index, automatic);
  }

  // Wait until FlatList has received the newly eligible page before scrolling.
  useEffect(() => {
    if (pending === undefined) return;
    setPending(undefined);
    if (pending === current + 1 && !picking) selectEpisode(pending, true);
  }, [pending, current, picking]);

  // Leave the final episode available for replay.
  function advance() {
    if (current >= count) return;
    if (numbers.includes(current + 1)) selectEpisode(current + 1, true);
    else void refreshAccess(true);
  }

  // Render only the active native decoder, with a placeholder on adjacent pages.
  function renderPage({ item }: { item: number }) {
    const episode = available.get(item);
    const nearby = Math.abs(current - item) <= 1;
    let content: ReactNode = null;
    if (!episode && current === item && loading) {
      content = failed ? <ReloadPlayback retry={retry} /> : <VideoLoader />;
    } else if (!episode && current === item) {
      content = <Pressable onPress={openEpisodes} accessibilityRole="button">
        <Text style={styles.label}>
          {'Episode ' + item + ' is not ready yet.'}
        </Text>
        <Text style={styles.label}>Choose episode</Text>
      </Pressable>;
    } else if (episode && current === item) {
      content = renderPlayer(episode, advance, picking || sliding, openEpisodes, {
        publish: setFollowing, onStarted: refreshAfterStart, automatic: automaticTarget === item,
      });
    }
    return <EpisodeSelection height={height} cover={coverUrl} selection={selection?.to === item ? selection : undefined}>
      {nearby && <EpisodePoster key={episode?.thumbnailUrl ?? 'cover'} thumbnail={episode?.thumbnailUrl} cover={coverUrl} />}
      {content}
    </EpisodeSelection>;
  }

  return (
    <View style={styles.container} onLayout={measure}>
      {!height && continued && title && <SeriesPreview title={title} coverUrl={coverUrl} />}
      {height > 0 && (
        <FlatList scrollEnabled={!scrubbing && !drawerActive} ref={list} onContentSizeChange={contentReady} data={numbers} pagingEnabled initialScrollIndex={eligible.indexOf(initialNumber)}
          ListFooterComponent={following && current === count ?
            <SeriesPreview height={height} title={following.title} coverUrl={following.coverUrl}
              advance={following.automatic && !picking && !scrubbing && !drawerActive ? advanceToSeries : undefined} /> : undefined}
          initialNumToRender={3} windowSize={3} getItemLayout={layout} renderItem={renderPage}
          onScroll={observeSlide} scrollEventThrottle={16} onScrollBeginDrag={beginDrag}
          onScrollEndDrag={settle.release} onMomentumScrollEnd={settle.finish} showsVerticalScrollIndicator={false} bounces={false} />
      )}
      <ControlLayer><PlayerHeader openDetails={openEpisodes} title={title} current={current} back={back} /></ControlLayer>
      {accessState === 'loading' && <VideoLoader />}
      {accessState === 'failed' && <ReloadPlayback retry={() => void refreshAccess()} />}
      {picking && <EpisodePicker seriesTitle={title} featuredCoverUrl={featuredCoverUrl} coverUrl={coverUrl} eligible={numbers} requiresUnlock={unpaid} dramaId={dramaId} episodes={episodes} total={count} current={current}
        setVisible={setPicking} selectEpisode={(number, animate) => selectEpisode(number, false, animate)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.playerBlack },
  label: { textAlign: 'center', color: colors.background, fontSize: 18, fontWeight: '700' },
});
