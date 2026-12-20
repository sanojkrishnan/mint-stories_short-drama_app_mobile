import { useEffect, useState } from 'react';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { ScrollView, Button, Text, View } from 'react-native';
import { MintCoinLoader } from '../loading/MintCoinLoader';
import { StoreOffers } from '../screens/StoreOffers';
import type { ForYouProps, PlayerProps } from '../navigation/HomeStack';
import { useNavigation, useRoute } from '@react-navigation/native';
import { colors } from '../theme/colors';
import { apiClient } from '../services/apiClient';
import { getWallet, watchAd, type Wallet } from '../services/rewards';

type Props = { number: number; guest: boolean; episodeId: string; retry: () => void };

// Offer an explicit unlock choice before charging or starting an ad.
export function UnlockEpisode({ number, guest, episodeId, retry }: Props) {
  const navigation = useNavigation<PlayerProps['navigation']>();
  const route = useRoute<PlayerProps['route'] | ForYouProps['route']>();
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
    if (route.name === 'Player') {
      const { eligible } = route.params;
      navigation.setParams({ episodeNumber: number, positionSeconds: 0,
        eligible: eligible.includes(number) ? eligible : [...eligible, number].sort((a, b) => a - b) });
    }
    navigation.getParent()?.navigate('Rewards', { showTasks: true });
  }

  return <ScrollView nestedScrollEnabled style={{ flexGrow: 0, maxHeight: '80%', marginHorizontal: 16, borderRadius: 20, backgroundColor: colors.ink }} contentContainerStyle={{ padding: 18, gap: 12 }}>
    <Text style={label}>{guest ? 'No free previews remaining. Sign in to keep watching.' : 'Unlock episode ' + number}</Text>
    {!guest && !wallet && !error && <MintCoinLoader />}
    {wallet && <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MintCoin size={30} /><Text style={label}>{mintAmount(wallet.coins)}</Text>
      </View>
      {wallet.coins < wallet.price ? <Text style={label}>You need {mintAmount(wallet.price - wallet.coins)} more. Choose how to continue.</Text> :
      <Button title={'Spend ' + mintAmount(wallet.price)} color={colors.primary}
        disabled={busy || wallet.coins < wallet.price} onPress={() => unlock(false)} />}
      <Button title={'Watch ad to unlock (' + wallet.watched.filter(id => id === episodeId).length + '/' + wallet.ads + ')'}
        color={colors.primary} disabled={busy} onPress={() => unlock(true)} />
      <Button title="Earn Mint Coins with tasks" color={colors.primary} disabled={busy} onPress={openTasks} />
      <StoreOffers
        wallet={wallet} text={colors.background} busy={busy} setBusy={setBusy}
        confirmed={next => {
          if (next.vipUntil) return retry();
          setWallet(next);
        }} />
    </>}
    {guest && <Button title="Sign in" color={colors.primary} disabled={busy}
      onPress={() => navigation.getParent()?.navigate('Profile')} />}
    {busy && <MintCoinLoader overlay />}
    {!!error && <><Text style={label}>{error}</Text><Button title="Refresh" color={colors.primary} onPress={retry} /></>}
  </ScrollView>;
}
