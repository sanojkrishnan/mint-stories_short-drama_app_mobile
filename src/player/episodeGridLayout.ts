export const episodeColumns = 5;

// Give every episode a fixed slot, including the last partial row.
export function episodeGridLayout(width: number) {
  const inset = Math.min(18, Math.max(8, Math.floor((width - 244) / 2)));
  const gap = Math.min(10, Math.max(4, Math.floor((width - 2 * inset) / 40)));
  const tileWidth = Math.floor((width - 2 * inset - gap * (episodeColumns - 1)) / episodeColumns);
  return { inset, gap, tileWidth };
}
