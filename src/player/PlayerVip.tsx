import { ErrorStrip } from '../loading/ErrorStrip';
import { useErrorAlert } from '../loading/useErrorAlert';
import { useEffect, useState } from 'react';
import { useVip } from '../services/VipMembership';
import { MintCoinLoader } from '../loading/MintCoinLoader';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { getVipOffers } from '../services/rewards';
import { StoreOffers } from '../screens/StoreOffers';
import { VipPlans } from '../screens/VipPlans';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';

type Props = { coinsOnly?: boolean; close: () => void; activate?: (expiry: string) => void; onProfile?: boolean };

// Read the latest entitlement every time the player opens the pass selector.
export function PlayerVip({ coinsOnly = false, close, activate, onProfile }: Props) {
  const { surface, goldText, goldDetail } = usePalette();
  const navigation = useNavigation();
  const { update } = useVip();
  const [offers, setOffers] = useState<Awaited<ReturnType<typeof getVipOffers>>>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useErrorAlert(failed && (coinsOnly ? 'Could not load coin packs.' : 'Could not load VIP plans.'), () => setAttempt(value => value + 1));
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
        backgroundColor: surface }} contentContainerStyle={{ padding: 12, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: goldText, flexShrink: 1, fontSize: 22, fontWeight: '900' }}>{coinsOnly ? 'Mint Coins' : 'VIP access'}</Text>
          <Pressable accessibilityRole="button" disabled={busy} onPress={dismiss} style={{ padding: 14 }}>
            <Text style={{ color: goldDetail }}>Close</Text>
          </Pressable>
        </View>
        {offers ? 'userId' in offers
          ? <StoreOffers coinsOnly={coinsOnly} vipOnly={!coinsOnly} wallet={offers} busy={busy} setBusy={setBusy} text={goldDetail}
              confirmed={wallet => {
                setOffers(wallet);
                if (wallet.vipUntil) {
                  activate?.(wallet.vipUntil);
                  close();
                }
              }} />
          : coinsOnly ? <Pressable accessibilityRole="button" onPress={signIn}
              style={{ backgroundColor: colors.coinGold, padding: 14, borderRadius: 14 }}>
              <Text style={{ color: colors.ink, fontWeight: '800', textAlign: 'center' }}>Sign in to buy Mint Coins</Text>
            </Pressable>
          : <VipPlans products={offers.products} guest select={signIn} />
          : failed ? <Pressable accessibilityRole="button" onPress={() => setAttempt(attempt + 1)}>
            <Text style={{ color: goldText, padding: 16 }}>Could not load {coinsOnly ? 'coin packs' : 'VIP plans'}. Tap to retry.</Text>
          </Pressable> : <MintCoinLoader />}
      </ScrollView>
    </View>
    <ErrorStrip modal />
  </Modal>;
}
