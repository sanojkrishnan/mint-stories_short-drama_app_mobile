import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { colors } from './colors';

// Keep the metallic highlight behind the label without animating over playback.
export function GoldPill({ children }: { children: ReactNode }) {
  return <View style={styles.pill}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" accessible={false}>
        <Defs>
          <LinearGradient id="goldBase" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={colors.coinHighlight} />
            <Stop offset="35%" stopColor={colors.coinGold} />
            <Stop offset="78%" stopColor={colors.coinGold} />
            <Stop offset="100%" stopColor={colors.coinEdge} stopOpacity={0.55} />
          </LinearGradient>
          <LinearGradient id="goldGlint" x1="0%" y1="0%" x2="100%" y2="65%">
            <Stop offset="0%" stopColor={colors.coinHighlight} stopOpacity={0} />
            <Stop offset="23%" stopColor={colors.coinHighlight} stopOpacity={0.12} />
            <Stop offset="38%" stopColor={colors.coinHighlight} stopOpacity={0.82} />
            <Stop offset="49%" stopColor={colors.coinHighlight} stopOpacity={0.32} />
            <Stop offset="65%" stopColor={colors.coinHighlight} stopOpacity={0} />
            <Stop offset="100%" stopColor={colors.coinHighlight} stopOpacity={0.48} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#goldBase)" />
        <Rect width="100%" height="100%" fill="url(#goldGlint)" />
      </Svg>
    </View>
    {children}
  </View>;
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 5, minHeight: 32, borderRadius: 18,
    overflow: 'hidden', backgroundColor: colors.coinGold, borderWidth: 1,
    borderColor: colors.coinHighlight + 'D0' },
});
