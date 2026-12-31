import assert from 'node:assert/strict';
import test from 'node:test';
import { startAdCooldown, secondsRemaining } from '../src/services/adCooldown.ts';

// All ad placements use the same viewer deadline, even after time spent in the background.
test('reward cooldown expires at exactly 30 seconds and stays scoped to its viewer', context => {
  context.mock.timers.enable({ apis: ['Date'], now: 100000 });
  startAdCooldown('viewer');
  assert.equal(secondsRemaining('viewer'), 30);
  assert.equal(secondsRemaining('other'), 0);
  context.mock.timers.tick(1000);
  assert.equal(secondsRemaining('viewer'), 29);
  context.mock.timers.tick(28999);
  assert.equal(secondsRemaining('viewer'), 1);
  context.mock.timers.tick(1);
  assert.equal(secondsRemaining('viewer'), 0);
});

// A previous wallet response cannot shorten an earned cooldown.
test('restore a partial cooldown without resetting the countdown', context => {
  context.mock.timers.enable({ apis: ['Date'], now: 200000 });
  startAdCooldown('restored', 7600);
  startAdCooldown('restored', 500);
  assert.equal(secondsRemaining('restored'), 8);
  context.mock.timers.tick(7600);
  assert.equal(secondsRemaining('restored'), 0);
});
