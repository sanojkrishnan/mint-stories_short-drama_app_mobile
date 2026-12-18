import { useEffect, useState } from 'react';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { ScrollView, Button, Text, View } from 'react-native';
import { StoreOffers } from '../screens/StoreOffers';
import { useNavigation } from '@react-navigation/native';
import { colors } from '../theme/colors';
import { apiClient } from '../services/apiClient';
import { getWallet, watchAd, type Wallet } from '../services/rewards';

type Props = { guest: boolean; episodeId: string; retry: () => void };

// Offer an explicit unlock choice before charging or starting an ad.
export function UnlockEpisode({ guest, episodeId, retry }: Props) {
  const navigation = useNavigation();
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

  return <ScrollView style={{ flexGrow: 0, maxHeight: '80%', marginHorizontal: 16, borderRadius: 20, backgroundColor: colors.ink }} contentContainerStyle={{ padding: 18, gap: 12 }}>
    <Text style={label}>{guest ? 'You have used all 10 free previews. Sign in to keep watching.' : 'Unlock this episode'}</Text>
    {wallet && <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <MintCoin size={30} /><Text style={label}>{mintAmount(wallet.coins)}</Text>
      </View>
      {wallet.coins < wallet.price ? <Text style={label}>Watch ads or buy Mint Coins to continue.</Text> :
      <Button title={'Spend ' + mintAmount(wallet.price)} color={colors.primary}
        disabled={busy || wallet.coins < wallet.price} onPress={() => unlock(false)} />}
      <Button title={'Watch rewarded ad (' + wallet.watched.filter(id => id === episodeId).length + '/' + wallet.ads + ')'}
        color={colors.primary} disabled={busy} onPress={() => unlock(true)} />
      <StoreOffers wallet={wallet} text={colors.background} busy={busy} setBusy={setBusy}
        confirmed={next => next.vipUntil ? retry() : setWallet(next)} />
    </>}
    <Button title={guest ? 'Sign in' : 'Earn Mint Coins'} color={colors.primary} disabled={busy}
      onPress={() => navigation.getParent()?.navigate(guest ? 'Profile' : 'Rewards')} />
    {!!error && <><Text style={label}>{error}</Text><Button title="Refresh" color={colors.primary} onPress={retry} /></>}
  </ScrollView>;
}
