import { clamp } from './math';

/** A frame callback. Return `true` while it still has work; it is dropped on `false` and must be woken again. */
export type FrameFn = (dt: number) => boolean;

const active = new Set<FrameFn>();
const timers: { at: number; fn: () => void }[] = [];
let now = 0;
let last = 0;
let running = false;
let paused = false;
let alarm: ReturnType<typeof setTimeout> | undefined;

/**
 * The one clock every component and effect runs on. Idle costs nothing: the loop stops when no callback is busy.
 * Set `paused` and call `advance()` to step frames by hand (tests, frame-by-frame review).
 */
export const clock = {
  get paused(): boolean {
    return paused;
  },
  set paused(value: boolean) {
    if (paused === value) return;
    paused = value;
    if (paused) stopWaiting();
    else if (clock.busy) start();
  },
  get now(): number {
    if (alarm === undefined) return now;
    return Math.min(timers[0]?.at ?? now, now + Math.max(0, performance.now() - last) / 1000);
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
  if (!Number.isFinite(ms)) return;
  const at = clock.now + ms / 1000;
  const i = timers.findLastIndex((q) => q.at <= at) + 1;
  if (!i) stopWaiting();
  timers.splice(i, 0, { at, fn });
  if (alarm !== undefined) return;
  start();
}

/**
 * Step the world by `dt` seconds. A frame callback or timer that throws is reported and dropped, never rethrown:
 * a throw out of here would leave the loop dead and stop every animation on the page.
 */
export function advance(dt: number): void {
  now += dt;
  let due = 0;
  for (const q of timers) {
    if (q.at > now) break;
    due++;
  }
  // A callback can schedule another zero-delay timer. Leave it for the next frame.
  if (due) {
    for (const q of timers.splice(0, due)) {
      try {
        q.fn();
      } catch (e) {
        console.error(e);
      }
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
  if (paused || !clock.busy) {
    running = false;
    return;
  }
  // Only the clock wakes on wall time. Callbacks still run on a frame, with a bounded dt.
  const delay = ((timers[0]?.at ?? now) - now) * 1000;
  if (!active.size && delay > 34) {
    running = false;
    alarm = setTimeout(start, Math.min(delay - 16, 2_147_483_647));
    return;
  }
  requestAnimationFrame(loop);
}

function stopWaiting(): void {
  if (alarm === undefined) return;
  now = clock.now;
  clearTimeout(alarm);
  alarm = undefined;
}

function start(): void {
  if (paused || running || typeof requestAnimationFrame === 'undefined') return;
  stopWaiting();
  running = true;
  last = performance.now();
  requestAnimationFrame(loop);
}
