import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';

// Layer two film frames and a reload badge on empty catalogue and section fallbacks.
export function StoryPlaceholder() {
  const { text, surface } = usePalette();
  return <Svg width={112} height={82} viewBox="0 0 112 82" accessible={false}>
    <Circle cx={54} cy={40} r={39} fill={colors.primary} opacity={0.09} />
    <Rect x={19} y={16} width={62} height={46} rx={9} rotation={-12} origin="50,39"
      fill={colors.primary} opacity={0.28} />
    <Rect x={25} y={17} width={62} height={46} rx={9} fill={surface} stroke={text} strokeWidth={2} />
    <Path d="M50 32 Q50 29 53 31 L65 38 Q68 40 65 42 L53 49 Q50 51 50 48Z" fill={colors.primary} />
    <G stroke={text} opacity={0.45} strokeLinecap="round" strokeWidth={3}>
      <Path d="M32 28v2m0 9v2m0 9v2M80 28v2m0 9v2" />
    </G>
    <Circle cx={84} cy={59} r={15} fill={colors.primary} stroke={surface} strokeWidth={3} />
    <Path d="M90 57a6.5 6.5 0 1 0 0 5 M90 52v5h-5" fill="none" stroke={colors.background}
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
