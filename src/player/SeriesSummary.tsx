import { useErrorAlert } from '../loading/useErrorAlert';
import { Spinner } from '../loading/Spinner';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { baseURL } from '../services/apiClient';
import { resolveCoverUrl } from '../services/coverUrl';
import { getSeriesMetadata } from '../services/drama';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';

type Props = {
  dramaId: string;
  total: number;
  seriesTitle?: string;
  featuredCoverUrl?: string;
  coverUrl?: string;
};

// Render the player artwork immediately while the complete synopsis loads.
export function SeriesSummary({ dramaId, total, seriesTitle, featuredCoverUrl, coverUrl }: Props) {
  const { text } = usePalette();
  const [story, setStory] = useState<Awaited<ReturnType<typeof getSeriesMetadata>>>();
  const [failed, setFailed] = useState(false);
  useErrorAlert(failed && 'Could not load series details.', () => setAttempt(value => value + 1));
  const [attempt, setAttempt] = useState(0);
  const [broken, setBroken] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);

  // Cancel the metadata request when the viewer dismisses the sheet.
  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    getSeriesMetadata(dramaId, controller.signal).then(result => {
      if (!controller.signal.aborted) setStory(result);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [dramaId, attempt]);

  const featured = resolveCoverUrl(story?.featuredCoverUrl ?? featuredCoverUrl, baseURL);
  const regular = resolveCoverUrl(story?.coverUrl ?? coverUrl, baseURL);
  const uri = featured && featured !== broken ? featured : regular;
  const count = story?.totalEpisodes || total;
  return <>
    <View style={styles.frame}>
      <View style={styles.hero}>
        {!!uri && <Image style={StyleSheet.absoluteFill} source={{ uri }} resizeMode="cover"
          fadeDuration={100} onError={() => { if (uri === featured) setBroken(uri); }} />}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="seriesFade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="22%" stopColor={colors.playerBlack} stopOpacity={0} />
                <Stop offset="100%" stopColor={colors.playerBlack} stopOpacity={0.88} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#seriesFade)" />
          </Svg>
        </View>
        <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>{story?.title ?? seriesTitle}</Text>
        <Text style={styles.meta}>{count} {count === 1 ? 'episode' : 'episodes'}</Text>
      </View>
    </View>
    <View style={styles.body}>
      {!story && !failed && <Spinner color={colors.primary} />}
      {!!story?.tags?.length && <View style={styles.tags}>
        {story.tags.map(tag => <Text key={tag} style={[styles.tag, { color: text }]}>{tag}</Text>)}
      </View>}
      {!!story?.synopsis && <>
        <View>
          <Text accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
            style={[styles.copy, styles.measure]} onTextLayout={event => setCanExpand(event.nativeEvent.lines.length > 3)}>
            {story.synopsis}
          </Text>
          <Text style={[styles.copy, { color: text }]} numberOfLines={expanded ? undefined : 3}>
            {story.synopsis}
          </Text>
        </View>
        {canExpand && <Pressable accessibilityRole="button"
          accessibilityState={{ expanded }} hitSlop={8} onPress={() => setExpanded(!expanded)}>
          <Text style={styles.more}>{expanded ? 'Show less' : 'Read more'}</Text>
        </Pressable>}
      </>}
      {failed && <Pressable accessibilityRole="button" onPress={() => setAttempt(attempt + 1)}>
        <Text style={{ color: text }}>Could not load details. Tap to retry.</Text>
      </Pressable>}
    </View>
  </>;
}

const styles = StyleSheet.create({
  frame: { width: '100%', padding: 6 },
  hero: { width: '100%', borderRadius: 20, overflow: 'hidden',
    aspectRatio: 16 / 9, backgroundColor: colors.ink,
    justifyContent: 'flex-end', padding: 18, gap: 5 },
  title: { color: colors.background, fontSize: 24, lineHeight: 28, letterSpacing: -0.5,
    fontWeight: '800', textShadowColor: colors.playerBlack, textShadowRadius: 5 },
  meta: { color: colors.background, fontSize: 13, fontWeight: '600' },
  body: { marginHorizontal: 18, gap: 9, paddingTop: 8 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { backgroundColor: colors.primary + '18', fontSize: 12, fontWeight: '600',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  measure: { position: 'absolute', opacity: 0, left: 0, right: 0 },
  copy: { fontSize: 14, lineHeight: 21, opacity: 0.86 },
  more: { fontSize: 13, color: colors.primary, fontWeight: '700' },
});
