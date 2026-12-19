export type ViewSample = { mediaSeconds?: number; activeSeconds: number; uniqueSeconds: number };
type Interval = { start: number; end: number };

// Combine overlapping media intervals so a rewind adds watch time but not extra coverage.
function uniqueDuration(intervals: Interval[]) {
  // Order intervals by their media position.
  intervals.sort((left, right) => left.start - right.start);
  let end = 0;
  let seconds = 0;
  for (const interval of intervals) {
    seconds += Math.max(0, interval.end - Math.max(interval.start, end));
    end = Math.max(end, interval.end);
  }
  return seconds;
}

// Track one playback across pauses, network retries and seeks.
export class WatchProgress {
  position: number;
  private previous?: { position: number; time: number };
  private intervals: Interval[] = [];
  private activeSeconds = 0;
  private mediaSeconds = 0;
  private variableSpeed = false;
  private nextReport = 5;
  private lastReport = 0;
  private nextSave = 10;
  private dirty = false;

  // Start at the saved playhead without crediting previously watched time.
  constructor(position: number) {
    this.position = position;
  }

  // Discard the interval spanning a pause, buffering change or background transition.
  interrupt() {
    this.previous = undefined;
  }

  // Retain the seek target for history without treating the jump as playback.
  seek(position: number) {
    this.interrupt();
    this.position = position;
    this.dirty = true;
  }

  // Accept only forward motion consistent with elapsed foreground time at the selected speed.
  observe(position: number, time: number, speed = 1): ViewSample | undefined {
    if (!Number.isFinite(position) || position < 0) return;
    const previous = this.previous;
    this.previous = { position, time };
    this.position = position;
    if (!previous) return;
    const delta = position - previous.position;
    const elapsed = (time - previous.time) / 1000;
    if (!Number.isFinite(speed) || speed < 0.5 || speed > 2) return;
    if (delta <= 0 || elapsed <= 0 || delta > elapsed * speed + 0.15 || elapsed > 1.5) return;
    this.dirty = true;
    this.variableSpeed ||= speed !== 1;
    this.mediaSeconds += delta;
    this.activeSeconds += delta / speed;
    const last = this.intervals[this.intervals.length - 1];
    if (last?.end === previous.position) last.end = position;
    else this.intervals.push({ start: previous.position, end: position });
    if (this.activeSeconds < this.nextReport) return;
    this.nextReport += 5;
    return this.flushView();
  }

  // Send a bounded snapshot so separate sessions can contribute distinct coverage.
  coverage() {
    if (this.intervals.length > 100) return undefined;
    return this.intervals.map(({ start, end }) => [start, end]);
  }

  // Include the final partial interval without counting a pause or seek as a view.
  flushView(): ViewSample | undefined {
    if (this.activeSeconds <= this.lastReport) return;
    this.lastReport = this.activeSeconds;
    const uniqueSeconds = Math.min(this.mediaSeconds, uniqueDuration([...this.intervals]));
    return { activeSeconds: this.activeSeconds, uniqueSeconds,
      ...(this.variableSpeed ? { mediaSeconds: this.mediaSeconds } : {}) };
  }

  // Schedule a checkpoint every ten watched seconds and flush changes on exit.
  checkpoint(exit = false) {
    if (!this.dirty || (!exit && this.activeSeconds < this.nextSave)) return;
    if (this.activeSeconds >= this.nextSave) this.nextSave += 10;
    this.dirty = false;
    return this.position;
  }
}
