import test from 'node:test';
import assert from 'node:assert/strict';
import { atOfferTop, isDrawerDrag, shouldCaptureDrawer, shouldExpand } from '../src/player/unlockGesture.ts';

// Keep taps and sideways movement available to child controls.
test('unlock drawer ignores tap jitter and horizontal gestures', () => {
  assert.equal(isDrawerDrag(2, 6), false);
  assert.equal(isDrawerDrag(44, 10), false);
  assert.equal(isDrawerDrag(2, -12), true);
  assert.equal(shouldExpand(false, 0, 0, 520), false);
});

// Returning from VIP to coin packs must not dismiss the drawer.
test('offers scroll both ways until a fresh downward drag starts at the top', () => {
  assert.equal(shouldCaptureDrawer(0, -90, 0), false);
  assert.equal(shouldCaptureDrawer(0, -90, 190), false);
  assert.equal(shouldCaptureDrawer(0, 250, 190), false);
  assert.equal(shouldCaptureDrawer(0, 35, 0), true);
  assert.equal(shouldCaptureDrawer(0, 3, 0), false);
});

// Returning to the top and pulling again are separate gestures.
test('native pulls dismiss only when the finger started at the top', () => {
  assert.equal(atOfferTop(120), false);
  assert.equal(atOfferTop(2), false);
  assert.equal(atOfferTop(0.4), true);
  assert.equal(atOfferTop(-3), true);
  assert.equal(shouldCaptureDrawer(0, 45, 0.4), true);
});

// A pull from the top uses the same close threshold as the handle.
test('unlock drawer closes on a downward pull or flick and stays open for browsing', () => {
  assert.equal(shouldExpand(true, 32, 0, 520), false);
  assert.equal(shouldExpand(true, 14, 0.8, 520), false);
  assert.equal(shouldExpand(true, -160, -1, 520), true);
  assert.equal(shouldExpand(true, 2, 0.8, 520), true);
  assert.equal(shouldExpand(false, -90, 0, 520), true);
  assert.equal(shouldExpand(false, -15, -1, 520), true);
});
