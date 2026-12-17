import { useRef, useState, type ReactNode } from 'react';
import { useEpisodeWindow } from './useEpisodeWindow';
import { ActivityIndicator, Pressable, FlatList, StyleSheet, Text, View, type LayoutChangeEvent,
  type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import type { Episode } from '../services/drama';
import { colors } from '../theme/colors';
import { PlayerHeader } from './PlayerHeader';
import { EpisodePoster } from './EpisodePoster';
import { EpisodePicker } from './EpisodePicker';

type Props = {
  title?: string;
  coverUrl?: string;
  commenting: boolean;
  dramaId: string;
  episodes: Episode[];
  total: number;
  initialNumber: number;
  back: () => void;
  renderPlayer: (episode: Episode, next: () => void, suspended: boolean, openEpisodes: () => void) => ReactNode;
};

// Give every episode number a page, including gaps in the ready catalogue.
export function EpisodePager({ coverUrl, title, commenting, dramaId, episodes, total, initialNumber, back, renderPlayer }: Props) {
  const target = useRef<number | null>(null);
  const list = useRef<FlatList<number>>(null);
  const [height, setHeight] = useState(0);
  const [current, setCurrent] = useState(initialNumber);
  const [sliding, setSliding] = useState(false);
  const [picking, setPicking] = useState(false);

  // Open the picker from the side controls.
  function openEpisodes() {
    setPicking(true);
  }

  const { available, failed, loading, retry } = useEpisodeWindow(dramaId, current, episodes, total);
  const count = Math.max(total, initialNumber, episodes.at(-1)?.episodeNumber ?? 0);
  const numbers = [...Array(count + 1).keys()].slice(1);

  // Measure the actual viewport after system bars and navigation settle.
  function measure(event: LayoutChangeEvent) {
    const nextHeight = event.nativeEvent.layout.height;
    if (!commenting && nextHeight > 0 && nextHeight !== height) {
      setHeight(nextHeight);
      if (height) list.current?.scrollToOffset({ offset: nextHeight * (current - 1), animated: false });
    }
  }

  // Compute offsets for distant jumps without rendering intermediate players.
  function layout(_: unknown, index: number) {
    return { length: height, offset: height * index, index };
  }

  // Select the page where native vertical paging stopped.
  function finishSwipe(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (commenting) return;
    target.current = null;
    setSliding(false);
    const number = Math.round(event.nativeEvent.contentOffset.y / height) + 1;
    setCurrent(Math.max(1, Math.min(count, number)));
  }

  // Some native programmatic scrolls finish without a momentum event.
  function observeSlide(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const destination = target.current;
    if (!destination) return;
    const distance = event.nativeEvent.contentOffset.y - (destination - 1) * height;
    if (Math.abs(distance) <= 1) {
      target.current = null;
      setSliding(false);
      setCurrent(destination);
    }
  }

  // Let a manual drag override automatic advancement.
  function beginDrag() {
    target.current = null;
    setSliding(false);
  }

  // Keep the outgoing decoder mounted until an adjacent slide reaches its destination.
  function selectEpisode(number: number) {
    setPicking(false);
    if (number === current) return;
    const adjacent = Math.abs(number - current) === 1;
    setSliding(adjacent);
    target.current = adjacent ? number : null;
    if (!adjacent) setCurrent(number);
    list.current?.scrollToIndex({ index: number - 1, animated: adjacent });
  }

  // Leave the final episode available for replay.
  function advance() {
    if (current < count) selectEpisode(current + 1);
  }

  // Render only the active native decoder, with a placeholder on adjacent pages.
  function renderPage({ item }: { item: number }) {
    const episode = available.get(item);
    const nearby = Math.abs(current - item) <= 1;
    let content: ReactNode = null;
    if (!episode && current === item && loading) {
      content = failed ? <Pressable onPress={retry} accessibilityRole="button">
        <Text style={styles.label}>Could not load episode. Retry</Text>
      </Pressable> : <ActivityIndicator color={colors.background} />;
    } else if (!episode && current === item) {
      content = <Pressable onPress={openEpisodes} accessibilityRole="button">
        <Text style={styles.label}>
          {'Episode ' + item + ' is not ready yet.'}
        </Text>
        <Text style={styles.label}>Choose episode</Text>
      </Pressable>;
    } else if (episode && current === item) {
      content = renderPlayer(episode, advance, picking || sliding, openEpisodes);
    }
    return <View style={{ height, justifyContent: 'center' }}>
      {nearby && <EpisodePoster key={episode?.thumbnailUrl ?? 'cover'} thumbnail={episode?.thumbnailUrl} cover={coverUrl} />}
      {content}
    </View>;
  }

  return (
    <View style={styles.container} onLayout={measure}>
      {height > 0 && (
        <FlatList scrollEnabled={!commenting} ref={list} data={numbers} pagingEnabled initialScrollIndex={initialNumber - 1}
          initialNumToRender={3} windowSize={3} getItemLayout={layout} renderItem={renderPage}
          onScroll={observeSlide} scrollEventThrottle={16} onScrollBeginDrag={beginDrag}
          onMomentumScrollEnd={finishSwipe} showsVerticalScrollIndicator={false} bounces={false} />
      )}
      <PlayerHeader title={title} current={current} back={back} />
      {picking && <EpisodePicker dramaId={dramaId} episodes={episodes} total={count} current={current}
        setVisible={setPicking} selectEpisode={selectEpisode} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  label: { textAlign: 'center', color: colors.background, fontSize: 18, fontWeight: '700' },
});
