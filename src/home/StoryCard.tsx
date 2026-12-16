import { createThemeStyles } from '../theme/ThemeProvider';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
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
};

/** Reset the image state whenever an editor replaces the cover. */
export function StoryCard(props: Props) {
  const uri = resolveCoverUrl(props.story.coverUrl, baseURL);
  return <StoryArtwork key={uri ?? 'placeholder'} {...props} uri={uri} />;
}

/** Keep the illustrated title visible until the remote image actually loads. */
function StoryArtwork({ story, index, open, bannerWidth, fillWidth, uri }: Props & { uri?: string }) {
  const styles = useStyles();
  const [hasCover, setHasCover] = useState(false);
  const accent = index % 2 === 0 ? colors.primary : colors.ink;
  const caption = story.lastEpisodeNumber ? 'Episode ' + story.lastEpisodeNumber : undefined;

  /** Pass the selected drama to the detail route. */
  function showDetail() {
    open?.(story);
  }

  return (
    <Pressable disabled={!open} accessibilityRole={open ? 'button' : 'image'}
      accessibilityLabel={story.title} onPress={showDetail}
      style={{ width: fillWidth ? '100%' : bannerWidth ?? 138 }}>
      <View style={[styles.art, !!bannerWidth && styles.banner, { backgroundColor: accent }]}>
        {!hasCover && (
          <>
            <View style={styles.orbit} />
            <View style={[styles.orbit, styles.inner]} />
            <Text style={styles.brand}>{bannerWidth ? 'MINT STORIES   /   FEATURED' : 'M  /  STORIES'}</Text>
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
                <Stop offset="0%" stopColor={colors.ink} stopOpacity={0} />
                <Stop offset="60%" stopColor={colors.ink} stopOpacity={0.8} />
                <Stop offset="100%" stopColor={colors.ink} stopOpacity={0.98} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#coverShade)" />
          </Svg>
        </View>
        <Text numberOfLines={2} style={[styles.title, !!bannerWidth && styles.large]}>{story.title}</Text>
      </View>
      {caption && <Text style={styles.label}>{caption}</Text>}
    </Pressable>
  );
}

// Prepare both palettes without changing the layout.
const useStyles = createThemeStyles(palette => StyleSheet.create({
  art: { height: 190, borderRadius: 18, padding: 14, overflow: 'hidden', justifyContent: 'space-between' },
  banner: { height: 216, padding: 22, borderRadius: 24 },
  orbit: {
    position: 'absolute', right: -60, top: -60, width: 200, height: 200, borderRadius: 100,
    borderWidth: 22, borderColor: colors.background, opacity: 0.14,
  },
  inner: { right: -10, top: -10, width: 100, height: 100, borderWidth: 12 },
  brand: { color: colors.background, fontWeight: '800', fontSize: 10, letterSpacing: 1.3 },
  shadow: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '66%' },
  title: { marginTop: 'auto', color: colors.background, fontWeight: '700', fontSize: 15, lineHeight: 19,
    textShadowColor: colors.ink, textShadowRadius: 4 },
  large: { fontSize: 22, lineHeight: 26, letterSpacing: -0.5 },
  label: { color: palette.text, fontWeight: '600', marginTop: 6, fontSize: 14 },
}));
