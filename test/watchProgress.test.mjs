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
