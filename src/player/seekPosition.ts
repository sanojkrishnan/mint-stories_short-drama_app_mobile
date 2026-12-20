// Use screen coordinates throughout a drag even if the thumb moves under the finger.
export function seekFraction(pageX: number, left: number, width: number, previous: number) {
  if (!Number.isFinite(pageX) || !Number.isFinite(left) || !Number.isFinite(width) || width <= 0) return previous;
  return Math.max(0, Math.min(1, (pageX - left) / width));
}

// Keep stale decoder updates from snapping the playhead back during a seek.
export function reachedTarget(position: number, target: number) {
  return Number.isFinite(position) && Math.abs(position - target) <= 0.8;
}
