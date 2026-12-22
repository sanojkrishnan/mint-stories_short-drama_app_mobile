import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { usePalette } from '../theme/ThemeProvider';
import { ThemeToggle } from '../theme/ThemeToggle';
import { useVip } from '../services/VipMembership';
import { CoinBalance } from './CoinBalance';

const headerPadding = 12;
const headerRowHeight = 46;
export const headerContentHeight = headerPadding + headerRowHeight;

type Props = {
  title: ReactNode;
  balance?: number | null;
  children?: ReactNode;
  back?: () => void;
};

// Anchor the persistent controls to the same safe-area offsets on every page.
export function ScreenHeader({ title, balance, children, back }: Props) {
  const { pass } = useVip();
  const { top, left, right } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { surface, text } = usePalette();
  const available = width - left - right;
  const fontSize = available < 350 ? 18 : available < 390 ? 22 : 26;
  return <View style={{ backgroundColor: surface, paddingTop: top + headerPadding }}>
    <View style={[styles.row, { paddingLeft: back ? 4 : 20 }]}>
      {back && <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} style={styles.action}>
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path d="M15 5L8 12L15 19" stroke={text} strokeWidth={2.5} strokeLinecap="round" fill="none" />
        </Svg>
      </Pressable>}
      <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
        style={[styles.title, { color: text, fontSize }]}>{title}</Text>
      {children && <View style={styles.action}>{children}</View>}
      {pass === null && <CoinBalance balance={balance} />}
      <ThemeToggle />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: { height: headerRowHeight, paddingRight: 10, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, fontWeight: '800', letterSpacing: -0.5, includeFontPadding: false },
  action: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
});
