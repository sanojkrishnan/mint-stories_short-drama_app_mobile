import { loadMobileAds } from './mobileAds';
import { Platform } from 'react-native';
import { apiClient, type ApiResponse } from './apiClient';

export type Task = { queue?: "video" | "follow"; builtin?: string; count?: number; limit?: number; _id: string; title: string; kind: 'ad' | 'manual'; url?: string; coins: number };
export type Product = { id: string; title?: string; days?: number; coins?: number; price: number;
  offer?: Product & { expiresAt: string } };
export type Wallet = { canPurchase: boolean; vipStartedAt?: string | null; vipUntil: string | null; products: Product[]; purchaseCount: number; checkin: { date: string; day: number; claimed: boolean; coins: number[] }; userId: string; coins: number; tasks: Task[]; serverTime: number;
  waits: { queue: 'video' | 'follow'; count: number; limit: number; available: number }[];
  feedbackCoins: number; price: number; freeEpisodes: number; ads: number; watched: string[]; unlocks: string[] };

// Guests receive the public pass list without wallet details.
export async function getVipOffers() {
  return (await apiClient.get<ApiResponse<Wallet | Pick<Wallet, 'products'>>>('/rewards/vip')).data.data;
}

// Refresh confirmed server balances after returning to the account or player.
export async function getWallet() {
  return (await apiClient.get<ApiResponse<Wallet>>('/rewards')).data.data;
}

// Load the native SDK only in builds configured for rewarded ads.
export async function watchAd(wallet: Wallet, kind: 'episode' | 'task' | 'checkin', id: string) {
  const unit = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_IOS_REWARDED_UNIT : process.env.EXPO_PUBLIC_ANDROID_REWARDED_UNIT;
  if (!unit) throw new Error('Rewarded ads are unavailable on this device.');
  const sdk = await loadMobileAds();
  if (!sdk) throw new Error('Rewarded ads are unavailable in this app build.');
  const { RewardedAd, RewardedAdEventType, AdEventType, default: ads } = sdk;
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
    const updated = next.tasks.find(task => task._id === id);
    const previous = wallet.tasks.find(task => task._id === id);
    if (kind === 'checkin') {
      if (next.checkin.claimed) return next;
      continue;
    }
    if (kind === 'task' ? !updated || (updated.count ?? 0) > (previous?.count ?? 0)
      : next.unlocks.includes(id) || next.watched.length > wallet.watched.length) return next;
  }
  throw new Error('Reward not confirmed yet. Please check again shortly.');
}
