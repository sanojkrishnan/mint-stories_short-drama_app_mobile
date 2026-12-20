// Keep each swipe aligned to a complete group even across server page boundaries.
export function storyPages<T>(stories: T[], capacity: number) {
  if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError('Invalid page size');
  const pages: T[][] = [];
  for (let start = 0; start < stories.length; start += capacity) {
    pages.push(stories.slice(start, start + capacity));
  }
  return pages;
}
