export type PageTarget = number | 'series' | null;

// Use list positions for sparse episode numbers. The continuation footer follows the last page.
export function targetIndex(target: PageTarget, numbers: number[]) {
  if (target === null) return -1;
  return target === 'series' ? numbers.length : numbers.indexOf(target);
}

// Ignore stale momentum events from a previous snap and repeated callbacks after completion.
export function settledPage(index: number, numbers: number[], target: PageTarget,
  dragOrigin: number | null, current: number, last: number, hasFooter: boolean): PageTarget {
  if (dragOrigin === null && index !== targetIndex(target, numbers)) return null;
  if (index === numbers.length && hasFooter && current === last &&
      (target === 'series' || dragOrigin === last)) return 'series';
  return numbers[index] ?? null;
}
