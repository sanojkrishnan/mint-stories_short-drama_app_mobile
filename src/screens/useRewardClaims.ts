import { useCallback, useRef, useState } from 'react';
import { apiClient, type ApiResponse } from '../services/apiClient';
import type { PendingReward, Task, Wallet } from '../services/rewards';

type Row = { task: Task; receipt?: PendingReward };

// Keep a task in the same slot when completion replaces its action with Claim.
export function useRewardClaims(wallet: Wallet | undefined, accept: (wallet: Wallet) => void, error: (message: string) => void) {
  const slots = useRef(new Map<string, number>()).current;
  const inFlight = useRef(false);
  const [collecting, setCollecting] = useState('');
  const [celebration, setCelebration] = useState<number>();
  const dismiss = useCallback(() => setCelebration(undefined), []);
  const receipts = wallet?.pendingRewards ?? [];
  const daily = receipts.find(item => item.taskId === 'checkin');
  const offers = new Map<string, Row>();
  for (const task of wallet?.tasks ?? []) {
    if (task.limit && (task.count ?? 0) >= task.limit) continue;
    if (task.kind === 'manual' && !task.url && !['invite', 'share'].includes(task.builtin ?? '')) continue;
    offers.set(task._id, { task });
  }
  for (const receipt of receipts) {
    const id = receipt.taskId;
    if (id === 'checkin' || offers.get(id)?.receipt) continue;
    offers.set(id, { receipt, task: { _id: id, kind: 'manual', title: receipt.title, coins: receipt.coins } });
  }
  for (const id of offers.keys()) if (!slots.has(id)) slots.set(id, slots.size);
  const rows = [...offers.values()].sort((a, b) => slots.get(a.task._id)! - slots.get(b.task._id)!);

  // Keep the receipt available for retry until the server confirms the payment.
  async function collect(receipt: PendingReward) {
    if (!wallet || inFlight.current || celebration !== undefined) return;
    inFlight.current = true;
    setCollecting(receipt._id);
    error('');
    try {
      const result = await apiClient.post<ApiResponse<{ coins: number; balance: number }>>(
        '/rewards/collect', { rewardId: receipt._id });
      const { coins, balance } = result.data.data;
      accept({ ...wallet, coins: balance, pendingRewards: receipts.filter(item => item._id !== receipt._id) });
      setCelebration(coins);
    } catch {
      error('Could not confirm your claim. Refresh rewards to check your balance.');
    } finally {
      inFlight.current = false;
      setCollecting('');
    }
  }

  return { rows, daily, collect, collecting, celebration, dismiss };
}
