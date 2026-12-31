import { secondsRemaining, startAdCooldown } from './adCooldown';
import { showRewardedAd, confirmationAttempts, confirmationInterval } from './mobileAds';
import { apiClient, type ApiResponse } from './apiClient';

export type Task = { queue?: "video" | "follow" | "subscribe"; builtin?: string; count?: number; limit?: number; _id: string; title: string; kind: 'ad' | 'manual'; url?: string; coins: number };
export type Product = { id: string; title?: string; days?: number; coins?: number; price: number;
  offer?: Product & { expiresAt: string } };
export type PendingReward = { _id: string; taskId: string; coins: number; title: string };
export type Wallet = { adCooldownUntil?: number; pendingRewards: PendingReward[];
  emptyQueues?: { queue: string; count: number; limit: number }[];
  episodeAds: { count: number; limit: number }; canPurchase: boolean; vipStartedAt?: string | null; vipUntil: string | null; products: Product[]; purchaseCount: number; checkin: { bonus: { count: number; limit: number }; date: string; day: number; claimed: boolean; coins: number[] }; userId: string; coins: number; tasks: Task[]; serverTime: number;
  waits: { queue: 'video' | 'follow' | 'subscribe'; count: number; limit: number; available: number }[];
  feedbackCoins: number; price: number; freeEpisodes: number; ads: number; watched: string[]; unlocks: string[] };

// Guests receive the public pass list without wallet details.
export async function getVipOffers() {
  return (await apiClient.get<ApiResponse<Wallet | Pick<Wallet, 'products'>>>('/rewards/vip')).data.data;
}

// Refresh confirmed server balances after returning to the account or player.
export async function getWallet() {
  const wallet = (await apiClient.get<ApiResponse<Wallet>>('/rewards')).data.data;
  startAdCooldown(wallet.userId, (wallet.adCooldownUntil ?? 0) - wallet.serverTime);
  return wallet;
}

let activeAd = false;

// Serialize ad presentation across the rewards screen and episode player.
export async function watchAd(wallet: Wallet, kind: 'episode' | 'task' | 'checkin', id: string) {
  if (wallet.vipUntil) throw new Error('VIP viewers do not need ads.');
  if (secondsRemaining(wallet.userId)) throw new Error('Please wait before watching another ad.');
  if (activeAd) throw new Error('Another reward is in progress.');
  const usage = kind === 'episode' ? wallet.episodeAds : kind === 'checkin' ? wallet.checkin.bonus : wallet.tasks.find(item => item._id === id);
  if (usage?.limit && (usage.count ?? 0) >= usage.limit) throw new Error('Daily ad limit reached.');
  activeAd = true;
  try {
    await showRewardedAd(wallet.userId, kind + ':' + id);
    startAdCooldown(wallet.userId);
    return await confirmReward(wallet, kind, id);
  } finally {
    activeAd = false;
  }
}

// Only accept changes for the requested reward on the original account.
async function confirmReward(wallet: Wallet, kind: 'episode' | 'task' | 'checkin', id: string) {
  for (let attempt = 0; attempt < confirmationAttempts; attempt++) {
    await new Promise(resolve => setTimeout(resolve, confirmationInterval));
    const next = await getWallet();
    if (next.userId !== wallet.userId) throw new Error('Account changed during this reward.');
    const updated = next.tasks.find(task => task._id === id);
    const previous = wallet.tasks.find(task => task._id === id);
    if (kind === 'checkin') {
      if (next.checkin.date === id && next.checkin.bonus.count > wallet.checkin.bonus.count) return next;
      continue;
    }
    if (kind === 'task' ? !updated || (updated.count ?? 0) > (previous?.count ?? 0)
      : next.unlocks.includes(id) || next.watched.filter(item => item === id).length > wallet.watched.filter(item => item === id).length) return next;
  }
  throw new Error('Reward not confirmed yet. Please check again shortly.');
}
