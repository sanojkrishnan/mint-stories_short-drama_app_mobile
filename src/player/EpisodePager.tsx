import { useRef, useState, type ReactNode } from 'react';
import { useEpisodeWindow } from './useEpisodeWindow';
import { ActivityIndicator, Pressable, FlatList, StyleSheet, Text, View, type LayoutChangeEvent,
  type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import type { Episode } from '../services/drama';
import { colors } from '../theme/colors';
import { PlayerHeader } from './PlayerHeader';
import { EpisodePicker } from './EpisodePicker';

type Props = {
  commenting: boolean;
  dramaId: string;
  episodes: Episode[];
  total: number;
  initialNumber: number;
  back: () => void;
  renderPlayer: (episode: Episode, next: () => void, suspended: boolean, openEpisodes: () => void) => ReactNode;
};

// Give every episode number a page, including gaps in the ready catalogue.
export function EpisodePager({ commenting, dramaId, episodes, total, initialNumber, back, renderPlayer }: Props) {
  const list = useRef<FlatList<number>>(null);
  const [height, setHeight] = useState(0);
  const [current, setCurrent] = useState(initialNumber);
  const [picking, setPicking] = useState(false);

  // Open the picker from the side controls.
  function openEpisodes() {
    setPicking(true);
  }

  const { available, failed, loading, retry } = useEpisodeWindow(dramaId, current, episodes);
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
    const number = Math.round(event.nativeEvent.contentOffset.y / height) + 1;
    setCurrent(Math.max(1, Math.min(count, number)));
  }

  // Move directly to an episode from the sheet or the playback end event.
  function selectEpisode(number: number) {
    setPicking(false);
    if (number === current) return;
    setCurrent(number);
    list.current?.scrollToIndex({ index: number - 1, animated: false });
  }

  // Leave the final episode available for replay.
  function advance() {
    if (current < count) selectEpisode(current + 1);
  }

  // Render only the active native decoder, with a placeholder on adjacent pages.
  function renderPage({ item }: { item: number }) {
    const episode = available.get(item);
    let content: ReactNode = <Text style={styles.label}>Episode {item}</Text>;
    if (!episode && current === item && loading) {
      content = failed ? <Pressable onPress={retry} accessibilityRole="button">
        <Text style={styles.label}>Could not load episode. Retry</Text>
      </Pressable> : <ActivityIndicator color={colors.background} />;
    } else if (!episode) {
      content = <Pressable onPress={openEpisodes} accessibilityRole="button">
        <Text style={styles.label}>
          {'Episode ' + item + ' is not ready yet.'}
        </Text>
        <Text style={styles.label}>Choose episode</Text>
      </Pressable>;
    } else if (current === item) {
      content = renderPlayer(episode, advance, picking, openEpisodes);
    }
    return <View style={{ height, justifyContent: 'center' }}>{content}</View>;
  }

  return (
    <View style={styles.container} onLayout={measure}>
      {height > 0 && (
        <FlatList scrollEnabled={!commenting} ref={list} data={numbers} pagingEnabled initialScrollIndex={current - 1}
          initialNumToRender={3} windowSize={3} getItemLayout={layout} renderItem={renderPage}
          onMomentumScrollEnd={finishSwipe} showsVerticalScrollIndicator={false} bounces={false} />
      )}
      <PlayerHeader current={current} back={back} />
      {picking && <EpisodePicker dramaId={dramaId} episodes={episodes} total={count} current={current}
        setVisible={setPicking} selectEpisode={selectEpisode} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  label: { textAlign: 'center', color: colors.background, fontSize: 18, fontWeight: '700' },
});
