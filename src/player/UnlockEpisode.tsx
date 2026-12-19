import { useEffect, useState } from 'react';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { ScrollView, Button, Pressable, Text, View } from 'react-native';
import { MintCoinLoader } from '../screens/MintCoinLoader';
import { StoreOffers } from '../screens/StoreOffers';
import type { PlayerProps } from '../navigation/HomeStack';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors } from '../theme/colors';
import { apiClient } from '../services/apiClient';
import { getWallet, watchAd, type Wallet } from '../services/rewards';

type Props = { number: number; guest: boolean; episodeId: string; retry: () => void };

// Offer an explicit unlock choice before charging or starting an ad.
export function UnlockEpisode({ number, guest, episodeId, retry }: Props) {
  const navigation = useNavigation<PlayerProps['navigation']>();
  const { eligible } = useRoute<PlayerProps['route']>().params;
  const [shop, setShop] = useState<'coins' | 'vip'>();
  const [wallet, setWallet] = useState<Wallet>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const label = { color: colors.background, fontSize: 17 };

  // Show current price and verified progress.
  useEffect(() => {
    if (!guest) getWallet().then(setWallet).catch(() => setError('Could not load balance.'));
  }, [guest]);

  // Retry playback after confirmation.
  async function unlock(ad: boolean) {
    if (!wallet || busy) return;
    setBusy(true);
    setError('');
    try {
      if (ad) {
        const next = await watchAd(wallet, 'episode', episodeId);
        setWallet(next);
        if (!next.unlocks.includes(episodeId)) return;
      } else await apiClient.post('/rewards/unlock', { episodeId });
      retry();
    } catch (failure) {
      setError(ad && failure instanceof Error ? failure.message : 'Unable to unlock. Refresh and try again.');
    } finally { setBusy(false); }
  }

  // Preserve the locked episode when the viewer switches tabs to earn coins.
  function openTasks() {
    navigation.setParams({ episodeNumber: number, positionSeconds: 0,
      eligible: eligible.includes(number) ? eligible : [...eligible, number].sort((a, b) => a - b) });
    navigation.getParent()?.navigate('Rewards', { showTasks: true });
  }

  // Keep both store options visible before expanding the selected price list.
  function storeButton(section: 'coins' | 'vip', title: string) {
    const expanded = shop === section;
    const prices = wallet?.products.filter(item => section === 'coins' ? item.coins : item.days)
      .map(item => item.offer?.price ?? item.price) ?? [];
    const startingPrice = prices.length ? ' from \u20b9' + Math.min(...prices).toLocaleString('en-IN') : '';
    return <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ expanded, disabled: busy }}
      onPress={() => setShop(expanded ? undefined : section)}
      style={{ minHeight: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
        backgroundColor: expanded ? colors.coinHighlight : colors.coinGold, opacity: busy ? 0.6 : 1 }}>
      <Text style={{ fontWeight: '800', fontSize: 16, color: colors.ink }}>{title}{startingPrice}</Text>
    </Pressable>;
  }

  return <ScrollView style={{ flexGrow: 0, maxHeight: '80%', marginHorizontal: 16, borderRadius: 20, backgroundColor: colors.ink }} contentContainerStyle={{ padding: 18, gap: 12 }}>
    <Text style={label}>{guest ? 'No free previews remaining. Sign in to keep watching.' : 'Unlock this episode'}</Text>
    {!guest && !wallet && !error && <MintCoinLoader />}
    {wallet && <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MintCoin size={30} /><Text style={label}>{mintAmount(wallet.coins)}</Text>
      </View>
      {wallet.coins < wallet.price ? <Text style={label}>You need {mintAmount(wallet.price - wallet.coins)} more. Choose how to continue.</Text> :
      <Button title={'Spend ' + mintAmount(wallet.price)} color={colors.primary}
        disabled={busy || wallet.coins < wallet.price} onPress={() => unlock(false)} />}
      <Button title={'Watch rewarded ad (' + wallet.watched.filter(id => id === episodeId).length + '/' + wallet.ads + ')'}
        color={colors.primary} disabled={busy} onPress={() => unlock(true)} />
      {storeButton('coins', 'Buy Mint Coins')}
      {storeButton('vip', 'Get a VIP pass')}
      <Button title="Earn Mint Coins with tasks" color={colors.primary} disabled={busy} onPress={openTasks} />
      {shop && <StoreOffers key={shop} coinsOnly={shop === 'coins'} vipOnly={shop === 'vip'}
        wallet={wallet} text={colors.background} busy={busy} setBusy={setBusy}
        confirmed={next => {
          if (next.vipUntil) return retry();
          setWallet(next);
          if (next.coins >= next.price) setShop(undefined);
        }} />}
    </>}
    {guest && <Button title="Sign in" color={colors.primary} disabled={busy}
      onPress={() => navigation.getParent()?.navigate('Profile')} />}
    {busy && <MintCoinLoader overlay />}
    {!!error && <><Text style={label}>{error}</Text><Button title="Refresh" color={colors.primary} onPress={retry} /></>}
  </ScrollView>;
}
