import assert from 'node:assert/strict';
import test from 'node:test';
import { createControlTimer } from '../src/player/controlTimer.ts';

// The first tap reveals controls, and only a visible tap reaches playback.
test('three seconds of playback hides controls and the first tap only reveals', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  let hidden = false;
  const timer = createControlTimer(value => { hidden = value; });
  context.mock.timers.tick(5000);
  assert.equal(hidden, false);
  timer.start();
  context.mock.timers.tick(2999);
  assert.equal(hidden, false);
  context.mock.timers.tick(1);
  assert.equal(hidden, true);
  timer.interact();
  assert.equal(timer.reveal(), true);
  assert.equal(hidden, false);
  assert.equal(timer.reveal(), false);
  context.mock.timers.tick(3000);
  assert.equal(hidden, true);
});

// Automatic transitions preserve hidden state until a tap or an access problem.
test('automatic scrolling, buffering and continued series keep overlays hidden', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  let hidden = false;
  const timer = createControlTimer(value => { hidden = value; });
  timer.start();
  timer.advance();
  timer.suspend();
  timer.start();
  context.mock.timers.tick(5000);
  assert.equal(hidden, true);
  assert.equal(timer.reveal(), true);
  assert.equal(hidden, false);
  timer.advance();
  const continued = createControlTimer(value => { hidden = value; }, true);
  continued.start();
  assert.equal(continued.reveal(), true);
  continued.advance();
  continued.stop();
  assert.equal(hidden, false);
});

// Pauses, sheets and unmounts cancel outstanding callbacks and clear hidden state.
test('interactions extend the deadline and playback interruptions restore controls', context => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  let hidden = false;
  const timer = createControlTimer(value => { hidden = value; });
  timer.start();
  context.mock.timers.tick(2500);
  timer.interact();
  context.mock.timers.tick(2500);
  assert.equal(hidden, false);
  timer.stop();
  context.mock.timers.tick(5000);
  assert.equal(hidden, false);
  timer.start();
  context.mock.timers.tick(3000);
  assert.equal(hidden, true);
  timer.stop();
  assert.equal(hidden, false);
  assert.equal(timer.reveal(), false);
});
