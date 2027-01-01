type Grant = { playbackId?: string; expiresAt: string; vipUntil?: string | null };

// Preserve the membership timer and avoid a request loop if the phone clock is ahead.
export function renewalDelay(grant: Grant, loadedAt: number, now: number) {
  const expiry = Date.parse(grant.expiresAt);
  if (!grant.playbackId || !Number.isFinite(expiry) || expiry <= loadedAt + 10000) return;
  if (grant.vipUntil && Date.parse(grant.vipUntil) <= expiry + 1000) return;
  return Math.max(0, expiry - now - 10000);
}
