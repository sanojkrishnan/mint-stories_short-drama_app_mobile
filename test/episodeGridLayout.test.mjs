import assert from 'node:assert/strict';
import test from 'node:test';
import { episodeColumns, episodeGridLayout } from '../src/player/episodeGridLayout.ts';

// Check five distinct slots with enough room for the episode number and lock.
test('episode grid fits full and partial rows without collapsing tiles', () => {
  assert.equal(episodeColumns, 5);
  for (const width of [280, 320, 360, 375.5, 390, 412, 430, 768]) {
    const { inset, gap, tileWidth } = episodeGridLayout(width);
    assert.ok(tileWidth >= 44);
    assert.ok(gap >= 4);
    for (let count = 1; count <= episodeColumns; count++) {
      const occupied = count * tileWidth + (count - 1) * gap;
      assert.ok(occupied <= width - 2 * inset);
    }
  }
});
