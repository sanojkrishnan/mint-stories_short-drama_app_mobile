import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from './colors';

// Draw the bevel, inset rim, folded M and mint leaf at any display size.
export function MintCoin({ size = 24 }: { size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
    <Circle cx={32} cy={33} r={30} fill={colors.coinEdge} />
    <Circle cx={32} cy={31} r={29} fill={colors.coinGold} stroke={colors.coinHighlight} strokeWidth={2} />
    <Circle cx={32} cy={31} r={24} stroke={colors.coinHighlight} strokeOpacity={0.52} strokeWidth={1.6} fill="none" />
    <Path d="M9 31A23 23 0 0 1 31 8" stroke={colors.coinHighlight} strokeWidth={2} strokeLinecap="round" fill="none" />
    <Path d="M16 44V21H22L32 33L42 21H48V44H41V32L32 43L23 32V44Z" fill={colors.coinEdge} />
    <Path d="M30 26C29 18 34 14 43 14C42 21 38 26 30 26Z" fill={colors.coinEdge} />
    <Path d="M30 26L37 19" stroke={colors.coinGold} strokeWidth={1.6} strokeLinecap="round" />
  </Svg>;
}

// Use the same currency name for balances, prices and payouts.
export function mintAmount(amount: number) {
  return amount.toLocaleString() + (amount === 1 ? ' Mint Coin' : ' Mint Coins');
}
