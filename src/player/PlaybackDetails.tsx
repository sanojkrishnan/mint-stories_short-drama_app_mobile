import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { colors } from '../theme/colors';
import { usePlayerControls } from './PlayerControls';

type Props = { title: string; synopsis?: string };

// Size the shade from the synopsis alone and leave the title above it.
export function PlaybackDetails({ title, synopsis }: Props) {
  const insets = useSafeAreaInsets();
  const copy = { paddingLeft: insets.left + 18, paddingRight: insets.right + 82 };
  const { opacity } = usePlayerControls();
  const translateY = opacity.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  return (
    <View pointerEvents="none" style={styles.footer}>
      <Animated.Text numberOfLines={1} style={[copy, styles.title,
        { marginBottom: synopsis ? 0 : 17, transform: [{ translateY }] }]}>{title}</Animated.Text>
      {!!synopsis && (
        <View style={styles.description}>
          <View style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <RadialGradient id="descriptionShade" cx="16%" cy="100%" rx="100%" ry="100%">
                  <Stop offset="0%" stopColor={colors.playerBlack} stopOpacity={0.62} />
                  <Stop offset="55%" stopColor={colors.playerBlack} stopOpacity={0.38} />
                  <Stop offset="100%" stopColor={colors.playerBlack} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#descriptionShade)" />
            </Svg>
          </View>
          <Animated.Text numberOfLines={2} style={[copy, styles.synopsis,
            { transform: [{ translateY }] }]}>{synopsis}</Animated.Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { position: 'absolute', left: 0, right: 0, bottom: 3 },
  description: { paddingTop: 9, paddingBottom: 25 },
  title: { fontSize: 20, lineHeight: 25, fontWeight: '800', letterSpacing: -0.35,
    color: colors.background, textShadowColor: colors.playerBlack, textShadowRadius: 5,
    textShadowOffset: { width: 0, height: 1 } },
  synopsis: { color: colors.background + 'E6', fontSize: 14, lineHeight: 20,
    textShadowColor: colors.playerBlack, textShadowRadius: 3 },
});
