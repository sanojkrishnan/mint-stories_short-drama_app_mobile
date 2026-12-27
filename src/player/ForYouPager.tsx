import { useErrorAlert } from '../loading/useErrorAlert';
import { ReloadPlayback } from './PlaybackIcon';
import { usePagerLayout } from './usePagerLayout';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { ForYouProps, PlayerProps } from '../navigation/HomeStack';
import { usePagedList } from '../catalogue/usePagedList';
import { getOpeners, type Opener } from '../services/forYou';
import { waitForHistory } from '../services/progress';
import type { Episode } from '../services/drama';
import { FilmReel } from '../loading/FilmReel';
import { colors } from '../theme/colors';
import { ControlLayer, usePlayerControls } from './PlayerControls';
import { EpisodePoster } from './EpisodePoster';
import { PlayerHeader } from './PlayerHeader';
import { EpisodePicker } from './EpisodePicker';
import { prepareEpisodes } from './useNextSeries';
import { usePageSettlement } from './usePageSettlement';

type Props = {
  commenting: boolean;
  renderPlayer: (episode: Episode, next: () => void, suspended: boolean, open: () => void,
    options: { opener: Opener }) => ReactNode;
};

// Mount only the visible opener so prefetching never consumes additional guest previews.
export function ForYouPager({ commenting, renderPlayer }: Props) {
  const navigation = useNavigation<ForYouProps['navigation']>();
  const { timer, scrubbing, drawerActive } = usePlayerControls();
  const cursor = useRef<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const [index, setIndex] = useState(0);
  const [pending, setPending] = useState(false);
  const [picker, setPicker] = useState<PlayerProps['route']['params']>();
  const [opening, setOpening] = useState(false);
  const [failed, setFailed] = useState(false);
  useErrorAlert(failed && 'Could not load episodes. Please try again.');

  // Keep the cursor independent of history changes while the feed is open.
  async function load(page: number, signal: AbortSignal) {
    if (page === 1) await waitForHistory();
    const result = await getOpeners(cursor.current, signal);
    if (!signal.aborted) cursor.current = result.nextCursor;
    return { items: result.items, hasMore: !!result.nextCursor };
  }

  const { items, phase, hasMore, loadMore, retry } = usePagedList(load, undefined, false);
  const current = items[index];
  const { list, height, measure, contentReady, cancelAlignment } = usePagerLayout<Opener>(index, commenting);

  // Discard late picker results after leaving the tab.
  useEffect(() => () => request.current?.abort(), []);

  // Ignore a stale snap when a keyboard or the slider owns the surface.
  function select(next: number) {
    if (commenting || scrubbing || drawerActive || !items[next]) return;
    if (next !== index) {
      setFailed(false);
      setPending(false);
      setIndex(next);
    }
  }

  const settle = usePageSettlement(height, select);

  // Advance through openers only, waiting for pagination at the end of a batch.
  useEffect(() => {
    if (!pending || commenting || opening || picker || scrubbing || drawerActive) return;
    if (items[index + 1]) {
      cancelAlignment();
      list.current?.scrollToOffset({ offset: (index + 1) * height, animated: true });
    } else if (hasMore && phase !== 'failed') loadMore();
    else {
      timer.stop();
      setPending(false);
    }
  }, [pending, index, height, items, hasMore, phase, commenting, opening, picker, scrubbing, drawerActive, timer]);

  // Fetch the full series only when the viewer requests its episode list.
  async function openEpisodes() {
    if (!current || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setOpening(true);
    setFailed(false);
    try {
      const series = await prepareEpisodes(current, controller.signal);
      if (controller.signal.aborted) return;
      if (series) setPicker(series);
      else setFailed(true);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (!controller.signal.aborted) setOpening(false);
      request.current = null;
    }
  }

  // Use a normal player for an explicit episode selection.
  function playEpisode(number: number) {
    if (!picker?.eligible.includes(number)) return;
    setPicker(undefined);
    if (number !== 1) navigation.navigate('Player', { ...picker, episodeNumber: number });
  }

  // Fill adjacent pages with posters until vertical scrolling settles.
  function renderPage({ item, index: position }: { item: Opener; index: number }) {
    return <View style={{ height }}>
      <EpisodePoster thumbnail={item.firstEpisode.thumbnailUrl} cover={item.coverUrl} />
      {position === index && renderPlayer(item.firstEpisode, () => setPending(true),
        opening || !!picker, openEpisodes, { opener: item })}
    </View>;
  }

  return <View style={{ flex: 1, backgroundColor: colors.playerBlack }} onLayout={measure}>
    {height > 0 && !!current && <FlatList ref={list} onContentSizeChange={contentReady} data={items} keyExtractor={item => item._id}
      pagingEnabled bounces={false} initialNumToRender={2} windowSize={3} showsVerticalScrollIndicator={false}
      scrollEnabled={!drawerActive && !scrubbing && !commenting && !opening && !picker}
      onScrollBeginDrag={() => { cancelAlignment(); settle.begin(); timer.reveal(); setPending(false); }}
      onScroll={settle.observe} scrollEventThrottle={16} onScrollEndDrag={settle.release}
      onMomentumScrollEnd={settle.finish} onEndReached={loadMore} onEndReachedThreshold={3}
      getItemLayout={(_, position) => ({ index: position, length: height, offset: height * position })}
      renderItem={renderPage} />}
    {(!current && phase === 'loading' || opening) && <FilmReel />}
    <ControlLayer><PlayerHeader openDetails={openEpisodes} current={1} title={current?.title} back={navigation.goBack} /></ControlLayer>
    {current && phase === 'loading' && index === items.length - 1 &&
      <Text accessibilityLiveRegion="polite" style={{ position: 'absolute', bottom: 24, alignSelf: 'center', color: colors.background }}>Loading more series...</Text>}
    {!current && phase === 'idle' && <Text style={{ alignSelf: 'center', top: '40%', color: colors.background }}>No playable series yet.</Text>}
    {(failed || (phase === 'failed' && (!current || index === items.length - 1))) &&
      <ReloadPlayback retry={failed ? openEpisodes : retry} />}
    {picker && <EpisodePicker {...picker} current={1} setVisible={() => setPicker(undefined)} selectEpisode={playEpisode} />}
  </View>;
}
