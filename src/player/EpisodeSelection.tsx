import { useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';
import { EpisodePoster } from './EpisodePoster';

export type Selection = { from: number; to: number; thumbnail?: string };

// Move the selected page and the previous poster together, regardless of jump distance.
export function EpisodeSelection({ selection, height, cover, children }: {
  selection?: Selection; height: number; cover?: string; children: ReactNode;
}) {
  const progress = useMemo(() => new Animated.Value(selection ? 0 : 1), [selection]);
  const [completed, setCompleted] = useState<Selection>();

  // Keep the new decoder mounted throughout the slide and release the old artwork afterward.
  useLayoutEffect(() => {
    if (!selection) return;
    const slide = Animated.timing(progress, {
      toValue: 1, duration: 280, easing: Easing.bezier(0.22, 0.7, 0.25, 1), useNativeDriver: true,
    });
    slide.start(({ finished }) => { if (finished) setCompleted(selection); });
    return () => slide.stop();
  }, [selection, progress]);

  const distance = selection && selection.to < selection.from ? -height : height;
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return <View style={{ height, overflow: 'hidden' }}>
    {selection && completed !== selection && (
      <Animated.View pointerEvents="none" style={[styles.page, { transform: [{ translateY: progress.interpolate({
        inputRange: [0, 1], outputRange: [0, -distance],
      }) }] }]}>
        <EpisodePoster thumbnail={selection.thumbnail} cover={cover} />
      </Animated.View>
    )}
    <Animated.View style={[styles.page, selection && { transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  page: { ...StyleSheet.absoluteFill, justifyContent: 'center', backgroundColor: colors.playerBlack },
});
