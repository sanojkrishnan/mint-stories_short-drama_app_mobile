import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { apiClient, type ApiResponse } from './apiClient';

export type Membership = { vipStartedAt?: string | null; vipUntil?: string | null };
type Pass = { vipStartedAt?: string | null; vipUntil: string };
type Status = { pass: Pass | null | undefined; update: (account: Membership) => void };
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
  const revision = useRef(0);

  // Apply profile and store confirmations without retaining contact or wallet details.
  const update = useCallback(({ vipUntil, vipStartedAt }: Membership) => {
    revision.current++;
    setPass(previous => {
      if (!vipUntil || Date.parse(vipUntil) <= Date.now()) return null;
      if (previous?.vipUntil === vipUntil && previous.vipStartedAt === vipStartedAt) return previous;
      return { vipUntil, vipStartedAt };
    });
  }, []);

  // Recheck entitlements after returning from the store or resuming the app.
  useEffect(() => {
    const controller = new AbortController();
    // Ignore delayed reads after a newer login or purchase.
    async function refresh() {
      const version = ++revision.current;
      try {
        const result = await apiClient.get<ApiResponse<Membership>>('/me', { signal: controller.signal });
        if (version === revision.current && !controller.signal.aborted) update(result.data.data);
      } catch {
        if (!controller.signal.aborted) setPass(previous => previous ?? null);
      }
    }
    void refresh();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void refresh(); });
    return () => { controller.abort(); listener.remove(); };
  }, [update]);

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

  return <Context.Provider value={{ pass, update }}>{children}</Context.Provider>;
}
