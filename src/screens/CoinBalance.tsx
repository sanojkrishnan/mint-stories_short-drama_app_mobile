import { useEffect, useState } from 'react';
import { useIsFocused, useNavigation, type NavigationProp } from '@react-navigation/native';
import { Pressable, Text } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { apiClient, type ApiResponse } from '../services/apiClient';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';

// Show the confirmed balance and link directly to coin tasks.
export function CoinBalance({ balance }: { balance?: number }) {
  const focused = useIsFocused();
  const navigation = useNavigation<NavigationProp<{ Tasks: undefined }>>();
  const [coins, setCoins] = useState<number>();
  const { text } = usePalette();
  // Refresh on return from the player or rewards.
  useEffect(() => {
    if (!focused || balance !== undefined) return;
    const controller = new AbortController();
    apiClient.get<ApiResponse<{ coins: number }>>('/me', { signal: controller.signal })
      .then(result => setCoins(result.data.data.coins))
      .catch(() => { if (!controller.signal.aborted) setCoins(undefined); });
    return () => controller.abort();
  }, [focused, balance]);
  const count = balance ?? coins;
  return <Pressable onPress={() => navigation.navigate('Tasks')} accessibilityRole="button"
    accessibilityLabel={count === undefined ? 'Coin tasks' : count + ' coins. Open tasks'}
    style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginHorizontal: 8,
      borderRadius: 22, backgroundColor: colors.primary + '1C', paddingHorizontal: 12, paddingVertical: 9 }}>
    <Svg width={20} height={20} viewBox="0 0 20 20">
      <Circle cx={10} cy={10} r={10} fill={colors.primary} />
      <Path d="M13 7a4 4 0 1 0 0 6" stroke={colors.background} strokeWidth={2} fill="none" strokeLinecap="round" />
    </Svg>
    <Text style={{ color: text, fontWeight: '800' }}>{count ?? '--'}</Text>
  </Pressable>;
}
