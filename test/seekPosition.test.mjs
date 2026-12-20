import assert from 'node:assert/strict';
import test from 'node:test';
import { seekFraction, reachedTarget } from '../src/player/seekPosition.ts';

test('drag forward then back using the fixed track origin', () => {
  const forward = seekFraction(310, 10, 400, 0);
  assert.equal(forward, 0.75);
  assert.equal(seekFraction(110, 10, 400, forward), 0.25);
  assert.equal(seekFraction(-20, 10, 400, forward), 0);
  assert.equal(seekFraction(480, 10, 400, forward), 1);
  assert.equal(seekFraction(NaN, 10, 400, forward), forward);
  assert.equal(seekFraction(110, 10, 0, forward), forward);
});

test('ignore old time samples after jumps in both directions', () => {
  assert.equal(reachedTarget(12, 65), false);
  assert.equal(reachedTarget(65, 12), false);
  assert.equal(reachedTarget(12.25, 12), true);
});
