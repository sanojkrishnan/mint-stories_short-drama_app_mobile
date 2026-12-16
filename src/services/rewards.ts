import { Platform } from 'react-native';
import { apiClient, type ApiResponse } from './apiClient';

export type Task = { _id: string; title: string; kind: 'ad' | 'manual'; url?: string; coins: number };
export type Wallet = { userId: string; coins: number; tasks: Task[]; pending: string[];
  price: number; ads: number; watched: string[]; unlocks: string[] };

// Refresh confirmed server balances after returning to the account or player.
export async function getWallet() {
  return (await apiClient.get<ApiResponse<Wallet>>('/rewards')).data.data;
}

// Load the native SDK only in builds configured for rewarded ads.
export async function watchAd(wallet: Wallet, kind: 'episode' | 'task', id: string) {
  const unit = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_IOS_REWARDED_UNIT : process.env.EXPO_PUBLIC_ANDROID_REWARDED_UNIT;
  if (!unit) throw new Error('Rewarded ads are unavailable on this device.');
  const { RewardedAd, RewardedAdEventType, AdEventType, default: ads } = await import('react-native-google-mobile-ads');
  await ads().initialize();
  const ad = RewardedAd.createForAdRequest(unit, {
    requestNonPersonalizedAdsOnly: true,
    serverSideVerificationOptions: { userId: wallet.userId, customData: kind + ':' + id },
  });
  // Wait until dismissal before refreshing the server's verified balance.
  await new Promise<void>((resolve, reject) => {
    // Release listeners after an error or dismissal.
    function finish(error?: unknown) {
      clearTimeout(timer);
      ad.removeAllListeners();
      if (error) reject(new Error('Ad unavailable. Please try again.'));
      else resolve();
    }
    const timer = setTimeout(() => finish(true), 20000);
    ad.addAdEventListener(AdEventType.ERROR, finish);
    ad.addAdEventListener(AdEventType.CLOSED, () => finish());
    ad.addAdEventListener(RewardedAdEventType.LOADED, () => {
      clearTimeout(timer);
      ad.show().catch(finish);
    });
    ad.load();
  });
  // Provider callbacks may arrive after the video closes.
  for (let attempt = 0; attempt < 5; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 1200));
    const next = await getWallet();
    if (kind === 'task' ? !next.tasks.some(task => task._id === id)
      : next.unlocks.includes(id) || next.watched.length > wallet.watched.length) return next;
  }
  throw new Error('Reward not confirmed yet. Finish the ad and refresh to check.');
}
