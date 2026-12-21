import { useVip } from '../services/VipMembership';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Pressable, Text } from 'react-native';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';

// Show the confirmed balance and link directly to coin tasks.
export function CoinBalance({ balance }: { balance?: number | null }) {
  const { profile } = useVip();
  const navigation = useNavigation<NavigationProp<{ Rewards: { showTasks: boolean } | undefined }>>();
  const { text } = usePalette();
  const count = profile?.coins ?? balance ?? undefined;
  return <Pressable onPress={() => navigation.navigate('Rewards', balance === undefined ? undefined : { showTasks: true })} accessibilityRole="button"
    accessibilityLabel={count === undefined ? 'Rewards' : mintAmount(count) + '. Open rewards'}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 5, width: 82, height: 38, marginHorizontal: 6,
      borderRadius: 22, backgroundColor: colors.primary + '1C', paddingHorizontal: 9, paddingVertical: 7 }}>
    <MintCoin size={24} />
    <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, color: text, fontWeight: '800', textAlign: 'center' }}>{count ?? '--'}</Text>
  </Pressable>;
}
