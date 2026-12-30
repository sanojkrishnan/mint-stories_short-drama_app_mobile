import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { apiClient, type ApiResponse } from './apiClient';

export type Membership = { vipStartedAt?: string | null; vipUntil?: string | null };
type Profile = Membership & {
  provider?: 'google' | 'facebook'; googleWebClientId?: string | null; type: 'guest' | 'registered';
  email?: string; phone?: string; id: string; coins: number; signupBonus: number; displayName?: string;
};
type Pass = { vipStartedAt?: string | null; vipUntil: string };
type Status = {
  pass: Pass | null | undefined;
  profile?: Profile;
  reloadAccount: () => Promise<void>;
  refresh: () => Promise<void>;
  adjustCoins: (amount: number) => void;
  update: (account: Membership & { coins?: number }) => void;
};
const Context = createContext<Status | null>(null);

// Consume the current server-confirmed entitlement across tabs and player screens.
export function useVip() {
  const status = useContext(Context);
  if (!status) throw new Error('VIP provider unavailable.');
  return status;
}

// Keep pass state local to a single signed-in or guest navigation tree.
export function VipMembership({ children }: { children: ReactNode }) {
  const [pass, setPass] = useState<Pass | null>();
  const [profile, setProfile] = useState<Profile>();
  const revision = useRef(0);

  // Keep all headers in sync from confirmed wallet and playback responses.
  const update = useCallback(({ vipUntil, vipStartedAt, coins }: Membership & { coins?: number }) => {
    if (coins !== undefined) {
      setProfile(previous => previous && previous.coins !== coins ? { ...previous, coins } : previous);
    }
    setPass(previous => {
      if (!vipUntil || Date.parse(vipUntil) <= Date.now()) return null;
      if (previous?.vipUntil === vipUntil && previous.vipStartedAt === vipStartedAt) return previous;
      return { vipUntil, vipStartedAt };
    });
  }, []);

  // Apply a confirmed credit or debit without another profile request.
  const adjustCoins = useCallback((amount: number) => {
    if (amount) setProfile(previous => previous && {
      ...previous, coins: Math.max(0, previous.coins + amount),
    });
  }, []);

  // Share one profile read at startup and accept explicit updates after account actions.
  const refresh = useCallback(async (signal?: AbortSignal) => {
    const version = ++revision.current;
    const result = await apiClient.get<ApiResponse<Profile>>('/me', { signal });
    if (version !== revision.current || signal?.aborted) return;
    setProfile(result.data.data);
    update(result.data.data);
  }, [update]);

  // Discard guest data once sign-in succeeds, even if the member read fails.
  const reloadAccount = useCallback(async () => {
    setProfile(undefined);
    setPass(undefined);
    const request = refresh();
    const version = revision.current;
    try { await request; } catch {
      if (version === revision.current) setPass(null);
    }
  }, [refresh]);

  // A new session owns its own account snapshot.
  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal).catch(() => {
      if (!controller.signal.aborted) setPass(previous => previous ?? null);
    });
    return () => controller.abort();
  }, [refresh]);

  // Revert to Rewards at the expiry instant even for passes longer than a timer interval.
  useEffect(() => {
    if (!pass) return;
    const expiry = Date.parse(pass.vipUntil);
    let timeout: ReturnType<typeof setTimeout>;
    // Recalculate after long waits and device sleep.
    function checkExpiry() {
      const remaining = expiry - Date.now();
      if (remaining <= 0) setPass(null);
      else timeout = setTimeout(checkExpiry, Math.min(remaining, 86400000));
    }
    checkExpiry();
    return () => clearTimeout(timeout);
  }, [pass]);

  return <Context.Provider value={{ pass, profile, refresh, reloadAccount, adjustCoins, update }}>{children}</Context.Provider>;
}
