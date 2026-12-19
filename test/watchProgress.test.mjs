import assert from 'node:assert/strict';
import test from 'node:test';
import { WatchProgress } from '../src/player/watchProgress.ts';

// Simulate decoder updates four times per second.
function watch(progress, start, seconds, clock = 0) {
  const samples = [];
  for (let tick = 0; tick <= seconds * 4; tick++) {
    const sample = progress.observe(start + tick / 4, clock + tick * 250);
    if (sample) samples.push(sample);
  }
  return samples;
}

// Verify the saved offset never counts toward the threshold.
test('resume reports cumulative totals every five watched seconds', () => {
  const progress = new WatchProgress(42);
  assert.deepEqual(watch(progress, 42, 18), [5, 10, 15].map(seconds => ({ activeSeconds: seconds, uniqueSeconds: seconds })));
});

// Exclude paused, buffered, background and skipped time.
test('interruptions and seeks do not add watch time', () => {
  const progress = new WatchProgress(0);
  assert.deepEqual(watch(progress, 0, 2), []);
  assert.equal(progress.observe(2, 20000), undefined);
  progress.interrupt();
  assert.deepEqual(watch(progress, 40, 1, 30000), []);
  progress.seek(80);
  assert.deepEqual(watch(progress, 80, 2, 35000), [{ activeSeconds: 5, uniqueSeconds: 5 }]);
});

// Count the same segment only once toward coverage.
test('rewatching adds active time and preserves distinct coverage', () => {
  const progress = new WatchProgress(0);
  watch(progress, 0, 3);
  progress.seek(1);
  assert.deepEqual(watch(progress, 1, 2, 4000), [{ activeSeconds: 5, uniqueSeconds: 3 }]);
  progress.interrupt();
  assert.deepEqual(watch(progress, 3, 8, 10000), [{ activeSeconds: 10, uniqueSeconds: 8 }]);
  assert.deepEqual(progress.flushView(), { activeSeconds: 13, uniqueSeconds: 11 });
  assert.equal(progress.flushView(), undefined);
});

// Verify rate changes preserve real time and never add skipped footage.
test('variable playback speed separates viewing time from coverage', () => {
  const progress = new WatchProgress(0);
  progress.observe(0, 0, 2);
  for (let tick = 1; tick <= 8; tick++) progress.observe(tick / 2, tick * 250, 2);
  progress.seek(30);
  progress.observe(30, 3000, 0.5);
  for (let tick = 1; tick <= 8; tick++) progress.observe(30 + tick / 8, 3000 + tick * 250, 0.5);
  assert.deepEqual(progress.flushView(), { activeSeconds: 4, mediaSeconds: 5, uniqueSeconds: 5 });
  assert.deepEqual(progress.coverage(), [[0, 4], [30, 31]]);
});

// Check the periodic and exit positions after resuming.
test('history saves at ten-second intervals and on exit', () => {
  const progress = new WatchProgress(20);
  assert.equal(progress.checkpoint(true), undefined);
  watch(progress, 20, 9);
  assert.equal(progress.checkpoint(), undefined);
  watch(progress, 29, 1, 9000);
  assert.equal(progress.checkpoint(), 30);
  watch(progress, 30, 10, 10000);
  assert.equal(progress.checkpoint(), 40);
  progress.seek(5);
  assert.equal(progress.checkpoint(true), 5);
});
