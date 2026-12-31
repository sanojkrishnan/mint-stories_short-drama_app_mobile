import { useEffect, useState } from 'react';

const deadlines = new Map<string, number>();
const listeners = new Set<() => void>();

// Only extend the active deadline, even when older wallet requests finish late.
export function startAdCooldown(userId: string, milliseconds = 30_000) {
  if (!(milliseconds > 0)) return;
  const deadline = Date.now() + Math.min(milliseconds, 30_000);
  if ((deadlines.get(userId) ?? 0) >= deadline) return;
  deadlines.set(userId, deadline);
  listeners.forEach(notify => notify());
}

// Derive whole seconds from elapsed time so backgrounding never pauses the timer.
export function secondsRemaining(userId?: string) {
  if (!userId) return 0;
  return Math.max(0, Math.ceil(((deadlines.get(userId) ?? 0) - Date.now()) / 1000));
}

// Tick only while this viewer has a cooldown, without polling the API.
export function useAdCooldown(userId?: string) {
  const [, refresh] = useState(0);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Reschedule at the next visible second boundary.
    function update() {
      clearTimeout(timer);
      refresh(value => value + 1);
      const remaining = userId ? (deadlines.get(userId) ?? 0) - Date.now() : 0;
      if (remaining > 0) timer = setTimeout(update, remaining % 1000 || 1000);
    }
    listeners.add(update);
    update();
    return () => { clearTimeout(timer); listeners.delete(update); };
  }, [userId]);
  return secondsRemaining(userId);
}
