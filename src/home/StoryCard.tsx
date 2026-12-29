import { createThemeStyles, usePalette } from '../theme/ThemeProvider';
import { memo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { baseURL } from '../services/apiClient';
import { resolveCoverUrl } from '../services/coverUrl';
import type { Story } from '../services/home';
import { colors } from '../theme/colors';

type Props = {
  story: Story;
  index: number;
  open?: (story: Story) => void;
  bannerWidth?: number;
  fillWidth?: boolean;
  tileWidth?: number;
};

/** Reset the image state whenever an editor replaces the cover. */
export const StoryCard = memo(function StoryCard(props: Props) {
  const uri = resolveCoverUrl((props.bannerWidth && props.story.featuredCoverUrl) || props.story.coverUrl, baseURL);
  return <StoryArtwork key={uri ?? 'placeholder'} {...props} uri={uri} />;
});

/** Keep the illustrated title visible until the remote image actually loads. */
function StoryArtwork({ story, index, open, bannerWidth, fillWidth, tileWidth, uri }: Props & { uri?: string }) {
  const styles = useStyles();
  const { dark } = usePalette();
  const [hasCover, setHasCover] = useState(false);
  const accent = index % 2 === 0 ? colors.primary : colors.ink;
  const views = story.viewCount ?? 0;
  const caption = story.lastEpisodeNumber ? 'Episode ' + story.lastEpisodeNumber : undefined;

  /** Pass the selected drama to the detail route. */
  function showDetail() {
    open?.(story);
  }

  return (
    <Pressable disabled={!open} accessibilityRole={open ? 'button' : 'image'}
      accessibilityLabel={story.title + ', ' + views + (views === 1 ? ' view' : ' views')} onPress={showDetail}
      style={({ pressed }) => ({ width: fillWidth ? '100%' : bannerWidth ?? tileWidth ?? 138,
        opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
      <View style={[styles.art, !!(tileWidth || fillWidth) && styles.tile, !!bannerWidth && styles.banner, { backgroundColor: accent }]}>
        {!hasCover && (
          <>
            <View style={styles.orbit} />
            <View style={[styles.orbit, styles.inner]} />
          </>
        )}
        {uri && (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover"
            // Replace the placeholder only after a successful decode.
            onLoad={() => setHasCover(true)}
            // Keep the title readable if the storage service is unavailable.
            onError={() => setHasCover(false)} />
        )}
        <View pointerEvents="none" style={styles.shadow}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="coverShade" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor={colors.playerBlack} stopOpacity={0} />
                <Stop offset="35%" stopColor={colors.playerBlack} stopOpacity={dark ? 0.28 : 0.14} />
                <Stop offset="65%" stopColor={colors.playerBlack} stopOpacity={dark ? 0.74 : 0.5} />
                <Stop offset="100%" stopColor={colors.playerBlack} stopOpacity={dark ? 0.88 : 0.68} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#coverShade)" />
          </Svg>
        </View>
        <View pointerEvents="none" style={styles.top}>
          {!!bannerWidth && <Text style={styles.featured}>FEATURED</Text>}
          <View style={styles.views}>
            <Svg width={17} height={17} viewBox="-1 -1 26 26">
              <Path d="M2 12Q12 -2 22 12Q12 26 2 12Z" stroke={colors.ink} strokeWidth={5} strokeLinejoin="round" fill="none" />
              <Path d="M2 12Q12 -2 22 12Q12 26 2 12Z" stroke={colors.background} strokeWidth={2.5} strokeLinejoin="round" fill="none" />
              <Circle cx={12} cy={12} r={3.5} stroke={colors.ink} strokeWidth={1.5} fill={colors.background} />
            </Svg>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.count}>{views.toLocaleString()}</Text>
          </View>
        </View>
        <Text numberOfLines={2} adjustsFontSizeToFit style={[styles.title, !!bannerWidth && styles.large]}>{story.title}</Text>
      </View>
      {caption && <Text style={styles.label}>{caption}</Text>}
    </Pressable>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  art: { aspectRatio: 9 / 16, borderRadius: 11, padding: 6, overflow: 'hidden', justifyContent: 'space-between' },
  tile: { aspectRatio: 3 / 4 },
  banner: { aspectRatio: 16 / 9, padding: 16, borderRadius: 18 },
  orbit: {
    position: 'absolute', right: -60, top: -60, width: 200, height: 200, borderRadius: 100,
    borderWidth: 22, borderColor: colors.background, opacity: 0.14,
  },
  inner: { right: -10, top: -10, width: 100, height: 100, borderWidth: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  featured: { color: colors.background, fontWeight: '800', fontSize: 11, letterSpacing: 1.3,
    textShadowColor: colors.ink, textShadowRadius: 4 },
  views: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  count: { flexShrink: 1, color: colors.background, fontSize: 11, fontWeight: '800',
    textShadowColor: colors.ink, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 2 },
  shadow: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '66%' },
  title: { marginTop: 'auto', color: colors.background, fontWeight: '700', fontSize: 14, lineHeight: 17,
    textShadowColor: colors.ink, textShadowRadius: 4 },
  large: { fontSize: 22, lineHeight: 26, letterSpacing: -0.5 },
  label: { color: palette.text, fontWeight: '600', marginTop: 4, fontSize: 11 },
}));
