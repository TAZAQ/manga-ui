import { afterEach, beforeEach, vi } from 'vitest';
import { advance, clock } from '../src/core/clock.ts';
import { setSeed } from '../src/core/math.ts';

/** Every canvas call is recorded, so tests can tell that an effect actually drew. */
export const calls: string[] = [];
const ctx = new Proxy(
  {},
  {
    get: (_t, key) => {
      if (key === 'createPattern') return () => ({});
      if (key === 'measureText') return (s: string) => ({ width: s.length * 8 });
      if (typeof key === 'string' && /^[a-z]/.test(key) && !['canvas', 'lineWidth', 'font'].includes(key))
        return (...a: unknown[]) => {
          calls.push(key);
          return a;
        };
      return 1;
    },
    set: () => true,
  },
);
// the MCP test runs in plain node, without a DOM
if (typeof HTMLCanvasElement !== 'undefined') vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ctx as never);
const noop = (): void => undefined;
vi.stubGlobal(
  'Path2D',
  class {
    moveTo = noop;
    lineTo = noop;
    arc = noop;
    ellipse = noop;
    quadraticCurveTo = noop;
    closePath = noop;
  },
);
// happy-dom has no Popover API: open/close flip an attribute and fire `toggle` the way browsers do
if (typeof HTMLElement !== 'undefined' && !('showPopover' in HTMLElement.prototype)) {
  const toggle = (el: HTMLElement, open: boolean): void => {
    if (el.hasAttribute('data-open') === open) return;
    const newState = open ? 'open' : 'closed';
    el.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState }));
    el.toggleAttribute('data-open', open);
    el.dispatchEvent(Object.assign(new Event('toggle'), { newState }));
  };
  Object.assign(HTMLElement.prototype, {
    showPopover(this: HTMLElement) {
      toggle(this, true);
    },
    hidePopover(this: HTMLElement) {
      toggle(this, false);
    },
  });
}
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') vi.stubGlobal('matchMedia', () => ({ matches: true }));

/** Run the shared clock forward by `seconds` in 1/60 s frames. */
export function run(seconds: number): void {
  for (let t = 0; t < seconds; t += 1 / 60) advance(1 / 60);
}

beforeEach(() => {
  clock.paused = true;
  setSeed(1);
  calls.length = 0;
});
afterEach(() => {
  run(3); // let every effect and timer finish so tests don't leak into each other
  setSeed(null);
});
