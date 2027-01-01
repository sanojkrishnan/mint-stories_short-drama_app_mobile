import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../theme/colors';
import { EpisodePoster } from './EpisodePoster';
import { SeriesIntro } from './SeriesIntro';

type Props = { title: string; coverUrl?: string; height?: number; advance?: () => void };

// Wait for the full footer to exist before asking native paging to scroll into it.
export function SeriesPreview({ title, coverUrl, height, advance }: Props) {
  const [measured, setMeasured] = useState(0);
  const requested = useRef(0);
  useEffect(() => {
    if (!height || !advance || Math.abs(measured - height) > 0.5 || requested.current === height) return;
    requested.current = height;
    advance();
  }, [height, measured, advance]);

  return <View pointerEvents="none" style={[styles.preview, height ? { height } : StyleSheet.absoluteFill]}
    onLayout={event => setMeasured(event.nativeEvent.layout.height)}>
    <EpisodePoster cover={coverUrl} />
    <SeriesIntro title={title} loading />
  </View>;
}

const styles = StyleSheet.create({
  preview: { backgroundColor: colors.playerBlack },
});
