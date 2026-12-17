import { clamp } from './math';

/** A frame callback. Return `true` while it still has work; it is dropped on `false` and must be woken again. */
export type FrameFn = (dt: number) => boolean;

const active = new Set<FrameFn>();
let timers: { at: number; fn: () => void }[] = [];
let now = 0;
let last = 0;
let running = false;

/**
 * The one clock every component and effect runs on. Idle costs nothing: the loop stops when no callback is busy.
 * Set `paused` and call `advance()` to step frames by hand (tests, frame-by-frame review).
 */
export const clock = {
  paused: false,
  get now(): number {
    return now;
  },
  get busy(): boolean {
    return active.size > 0 || timers.length > 0;
  },
};

/** Run `fn` every frame until it returns false. Waking an already active callback is a no-op. */
export function wake(fn: FrameFn): void {
  active.add(fn);
  start();
}

export function sleep(fn: FrameFn): void {
  active.delete(fn);
}

/** setTimeout on the shared clock, so pausing the clock pauses choreography too. */
export function later(ms: number, fn: () => void): void {
  timers.push({ at: now + ms / 1000, fn });
  start();
}

/**
 * Step the world by `dt` seconds. A frame callback or timer that throws is reported and dropped, never rethrown:
 * a throw out of here would leave the loop dead and stop every animation on the page.
 */
export function advance(dt: number): void {
  now += dt;
  const due = timers.filter((q) => q.at <= now).sort((a, b) => a.at - b.at);
  if (due.length) timers = timers.filter((q) => q.at > now);
  for (const q of due) {
    try {
      q.fn();
    } catch (e) {
      console.error(e);
    }
  }
  for (const fn of active) {
    let busy = false;
    try {
      busy = fn(dt);
    } catch (e) {
      console.error(e);
    }
    if (!busy) active.delete(fn);
  }
}

function loop(ms: number): void {
  if (!running) return;
  // a frame's timestamp can be earlier than the moment the loop started; long gaps (tab hidden) are capped
  const dt = clamp((ms - last) / 1000, 0, 0.034);
  last = ms;
  if (!clock.paused) advance(dt);
  if (!clock.busy) {
    running = false;
    return;
  }
  requestAnimationFrame(loop);
}

function start(): void {
  if (running || typeof requestAnimationFrame === 'undefined') return;
  running = true;
  last = performance.now();
  requestAnimationFrame(loop);
}
