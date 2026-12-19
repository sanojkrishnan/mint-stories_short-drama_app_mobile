import { useEffect, useState } from 'react';
import { useVip } from '../services/VipMembership';
import { MintCoinLoader } from '../screens/MintCoinLoader';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { getVipOffers } from '../services/rewards';
import { StoreOffers } from '../screens/StoreOffers';
import { VipPlans } from '../screens/VipPlans';
import { colors } from '../theme/colors';

type Props = { close: () => void; activate?: (expiry: string) => void; onProfile?: boolean };

// Read the latest entitlement every time the player opens the pass selector.
export function PlayerVip({ close, activate, onProfile }: Props) {
  const navigation = useNavigation();
  const { update } = useVip();
  const [offers, setOffers] = useState<Awaited<ReturnType<typeof getVipOffers>>>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Ignore responses after dismissal or a navigation change.
  useEffect(() => {
    let current = true;
    setFailed(false);
    getVipOffers().then(result => {
      if (!current) return;
      if ('userId' in result && result.vipUntil) {
        update(result);
        activate?.(result.vipUntil);
        close();
      } else setOffers(result);
    }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [attempt]);

  // Return to the same playback position unless checkout is still processing.
  function dismiss() {
    if (!busy) close();
  }

  // Guests can inspect every price before leaving the player to sign in.
  function signIn() {
    close();
    if (!onProfile) navigation.getParent()?.navigate('Profile');
  }

  return <Modal transparent animationType="fade" onRequestClose={dismiss}>
    <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.darkSurface + 'B3' }}>
      <Pressable accessible={false} onPress={dismiss} style={{ position: 'absolute', inset: 0 }} />
      <ScrollView style={{ flexGrow: 0, maxHeight: '85%', marginHorizontal: 16, borderRadius: 22,
        backgroundColor: colors.darkSurface }} contentContainerStyle={{ padding: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.coinGold, fontSize: 22, fontWeight: '900' }}>VIP access</Text>
          <Pressable accessibilityRole="button" disabled={busy} onPress={dismiss} style={{ padding: 14 }}>
            <Text style={{ color: colors.coinHighlight }}>Close</Text>
          </Pressable>
        </View>
        {offers ? 'userId' in offers
          ? <StoreOffers vipOnly wallet={offers} busy={busy} setBusy={setBusy} text={colors.coinHighlight}
              confirmed={wallet => {
                setOffers(wallet);
                if (wallet.vipUntil) {
                  activate?.(wallet.vipUntil);
                  close();
                }
              }} />
          : <VipPlans products={offers.products} guest select={signIn} />
          : failed ? <Pressable accessibilityRole="button" onPress={() => setAttempt(attempt + 1)}>
            <Text style={{ color: colors.coinGold, padding: 16 }}>Could not load VIP plans. Tap to retry.</Text>
          </Pressable> : <MintCoinLoader />}
      </ScrollView>
      {busy && <MintCoinLoader overlay />}
    </View>
  </Modal>;
}
