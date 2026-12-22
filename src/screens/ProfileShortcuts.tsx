import { usePurchaseAccess } from './usePurchaseAccess';
import { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { PlayerVip } from '../player/PlayerVip';
import { colors } from '../theme/colors';
import { createThemeStyles } from '../theme/ThemeProvider';
import { MintCoin } from '../theme/MintCoin';
import { VipBadge } from './VipPlans';

// Keep the existing VIP selector and Rewards tab accessible from either account state.
export function ProfileShortcuts() {
  const styles = useStyles();
  const canPurchase = usePurchaseAccess();
  const navigation = useNavigation<NavigationProp<{ Rewards: { showTasks: boolean } }>>();
  const [visible, setVisible] = useState(false);

  // Preserve any partially entered sign-in details under the pass selector.
  function openVip() {
    Keyboard.dismiss();
    if (canPurchase()) setVisible(true);
  }

  return <View style={styles.row}>
    <Pressable accessibilityRole="button" accessibilityLabel="View VIP passes" onPress={openVip}
      style={({ pressed }) => [styles.button, styles.vip, pressed && styles.pressed]}>
      <VipBadge />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Rewards" onPress={() => navigation.navigate('Rewards', { showTasks: true })}
      style={({ pressed }) => [styles.button, styles.rewards, pressed && styles.pressed]}>
      <MintCoin size={26} />
      <Text style={styles.label}>Rewards</Text>
    </Pressable>
    {visible && <PlayerVip onProfile close={() => setVisible(false)} />}
  </View>;
}

const useStyles = createThemeStyles(palette => StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  button: { flexGrow: 1, flexBasis: 128, minHeight: 56, padding: 10, borderRadius: 16,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  vip: { backgroundColor: palette.surface, borderWidth: 1, borderColor: colors.coinGold },
  rewards: { backgroundColor: palette.dark ? palette.panel : colors.coinHighlight, borderWidth: 1, borderColor: colors.coinGold },
  label: { color: palette.text, fontWeight: '800', fontSize: 16, flexShrink: 1 },
  pressed: { opacity: 0.7 },
}));
