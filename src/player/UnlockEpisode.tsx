import { useAdCooldown } from '../services/adCooldown';
import { useErrorAlert } from '../loading/useErrorAlert';
import { ReloadPlayback } from './PlaybackIcon';
import { useEffect, useState } from 'react';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { MintCoinLoader } from '../loading/MintCoinLoader';
import { UnlockOptions } from './UnlockOptions';
import { StoreOffers } from '../screens/StoreOffers';
import type { ForYouProps, PlayerProps } from '../navigation/HomeStack';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors } from '../theme/colors';
import { usePalette } from '../theme/ThemeProvider';
import { unlockWithCoins } from '../services/playback';
import { getWallet, watchAd, type Wallet } from '../services/rewards';

type Props = { onSpent: (amount: number) => void; number: number; episodeId: string; retry: () => void };

// Offer an explicit unlock choice before charging or starting an ad.
export function UnlockEpisode({ number, episodeId, retry, onSpent }: Props) {
  const { text } = usePalette();
  const { height, width, fontScale } = useWindowDimensions();
  const compact = height < 620 || width / fontScale < 330;
  const navigation = useNavigation<PlayerProps['navigation']>();
  const route = useRoute<PlayerProps['route'] | ForYouProps['route']>();
  const [wallet, setWallet] = useState<Wallet>();
  const cooldown = useAdCooldown(wallet?.userId);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<'ad' | 'coins'>();
  const [error, setError] = useState('');
  useErrorAlert(error);
  const [showOffers, setShowOffers] = useState(false);

  const [attempt, setAttempt] = useState(0);

  // Show current price and verified progress.
  useEffect(() => {
    let active = true;
    setError('');

    // Retry only the wallet read, never a purchase or an ad.
    async function loadBalance() {
      try {
        const next = await getWallet();
        if (!active) return;
        setError('');
        setWallet(next);
      } catch {
        if (!active) return;
        setError('Could not load balance.');
      }
    }

    void loadBalance();
    return () => { active = false; };
  }, [attempt]);

  // Retry playback after confirmation.
  async function unlock(ad: boolean) {
    if (!wallet || busy) return;
    setPending(ad ? 'ad' : 'coins');
    setBusy(true);
    setError('');
    try {
      if (ad) {
        const next = await watchAd(wallet, 'episode', episodeId);
        setWallet(next);
        if (!next.unlocks.includes(episodeId)) return;
      } else onSpent(await unlockWithCoins(episodeId));
      retry();
    } catch (failure) {
      setError(ad && failure instanceof Error ? failure.message : 'Unable to unlock. Please try again.');
    } finally { setPending(undefined); setBusy(false); }
  }

  // Preserve the locked episode when the viewer switches tabs to earn coins.
  function openTasks() {
    if (route.name === 'Player') {
      const { eligible } = route.params;
      navigation.setParams({ episodeNumber: number, positionSeconds: 0,
        eligible: eligible.includes(number) ? eligible : [...eligible, number].sort((a, b) => a - b) });
    }
    navigation.getParent()?.navigate('Rewards', { showTasks: true });
  }

  const watched = wallet?.watched.filter(id => id === episodeId).length ?? 0;
  return <View style={styles.screen}>
    <View style={[styles.center, compact && { gap: 6, paddingHorizontal: 10 }]}>
      {!wallet && !error && <MintCoinLoader onVideo />}
      {wallet && <>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.title}>Unlock episode {number}</Text>
        <Pressable accessibilityRole="button" disabled={busy || cooldown > 0 || wallet.episodeAds?.count >= wallet.episodeAds?.limit} onPress={() => unlock(true)}
          style={({ pressed }) => [styles.watch, { opacity: cooldown ? 0.55 : pressed ? 0.7 : 1 }]}>
          {pending === 'ad' ? <MintCoinLoader compact /> : <View style={styles.play} />}
          <Text numberOfLines={1} adjustsFontSizeToFit style={styles.action}>{cooldown ? 'Watch ad in ' + cooldown + 's' : wallet.episodeAds?.count >= wallet.episodeAds?.limit ? 'Daily ad limit reached' : 'Watch ad to unlock'}</Text>
        </Pressable>
        {wallet.coins >= wallet.price ? (
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => unlock(false)}
            style={({ pressed }) => [styles.spend, { opacity: pressed ? 0.8 : 1 }]}>
            {pending === 'coins' ? <MintCoinLoader compact /> : <MintCoin size={28} />}
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.action, styles.spendLabel]}>
              Spend {mintAmount(wallet.price)}
            </Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" disabled={busy} onPress={openTasks}
            style={({ pressed }) => [styles.tasks, { opacity: pressed ? 0.7 : 1 }]}>
            <MintCoin size={21} /><Text numberOfLines={1} adjustsFontSizeToFit style={styles.action}>Earn coins with tasks</Text>
          </Pressable>
        )}
        {wallet.ads > 1 && <Text style={styles.note}>{watched} of {wallet.ads} ads watched</Text>}
      </>}
    </View>
    {!wallet && !!error && <ReloadPlayback retry={() => setAttempt(value => value + 1)} />}
    {wallet && <UnlockOptions key={episodeId} busy={busy} open={showOffers} setOpen={setShowOffers}>
      <Text style={[styles.note, { color: text }]}>Balance: {mintAmount(wallet.coins)}  |  Unlock: {mintAmount(wallet.price)}</Text>
      <StoreOffers wallet={wallet} text={text} busy={busy} setBusy={setBusy}
        confirmed={next => {
          setShowOffers(false);
          if (next.vipUntil) return retry();
          setWallet(next);
        }} />
    </UnlockOptions>}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', justifyContent: 'center' },
  center: { alignItems: 'center', gap: 14, paddingHorizontal: 20 },
  title: { color: colors.background, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  watch: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primary,
    borderRadius: 32, minHeight: 60, paddingVertical: 14, paddingHorizontal: 28 },
  play: { borderLeftWidth: 15, borderLeftColor: colors.background, borderTopWidth: 10, borderBottomWidth: 10,
    borderTopColor: 'transparent', borderBottomColor: 'transparent' },
  action: { color: colors.background, fontSize: 17, fontWeight: '700', flexShrink: 1 },
  note: { color: colors.background, fontSize: 14, textAlign: 'center' },
  tasks: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, minHeight: 48,
    borderRadius: 24, borderColor: colors.background + '55', borderWidth: 1 },
  spend: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.coinGold, borderColor: colors.coinHighlight, borderWidth: 1,
    borderRadius: 32, minHeight: 58, paddingVertical: 12, paddingHorizontal: 26 },
  spendLabel: { color: colors.darkSurface, fontWeight: '800' },
});
