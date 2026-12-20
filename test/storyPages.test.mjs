import test from 'node:test';
import assert from 'node:assert/strict';
import { storyPages } from '../src/home/storyPages.ts';

test('new results fill the previous partial grid in catalogue order', () => {
  const stories = Array.from({ length: 40 }, (_, index) => index);
  const preview = storyPages(stories.slice(0, 20), 12);
  const loaded = storyPages(stories, 12);
  assert.deepEqual(preview.map(page => page.length), [12, 8]);
  assert.deepEqual(loaded.map(page => page.length), [12, 12, 12, 4]);
  assert.deepEqual(loaded[0], preview[0]);
  assert.deepEqual(loaded.flat(), stories);
  assert.deepEqual(storyPages([], 12), []);
  assert.deepEqual(storyPages([1, 2], 1), [[1], [2]]);
});
