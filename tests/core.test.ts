import { describe, expect, it, vi } from 'vitest';
import { advance, clock, later, sleep, wake } from '../src/core/clock.ts';
import { burst, createLayer, liveEffects, palette, puff, removeLayer, shards, slash, sparkle, spawn, speedLines, splash, ticks, wobble } from '../src/core/fx.ts';
import { clamp, easeBack, easeIn, easeOut, lerp, rnd, setSeed } from '../src/core/math.ts';
import { paintWord, sfx } from '../src/core/sfx.ts';
import { Spring } from '../src/core/spring.ts';
import { calls, run } from './setup.ts';

describe('Spring', () => {
  it('overshoots its target and then settles on it', () => {
    const s = new Spring(0, 300, 12);
    s.to = 1;
    let peak = 0;
    for (let i = 0; i < 240; i++) peak = Math.max(peak, s.step(1 / 60));
    expect(peak).toBeGreaterThan(1);
    expect(s.settled).toBe(true);
    expect(s.x).toBeCloseTo(1, 3);
  });
  it('lands exactly on its target once settled', () => {
    const s = new Spring(0, 520, 14);
    s.to = 1;
    for (let i = 0; i < 300 && !s.settled; i++) s.step(1 / 60);
    expect(s.x).toBe(1);
    expect(s.v).toBe(0);
  });
  it('ignores non-positive and NaN steps', () => {
    const s = new Spring(2);
    s.to = 5;
    expect(s.step(0)).toBe(2);
    expect(s.step(Number.NaN)).toBe(2);
  });
  it('set() jumps with no motion', () => {
    const s = new Spring(0);
    s.v = 9;
    s.set(3);
    expect([s.x, s.to, s.v, s.settled]).toEqual([3, 3, 0, true]);
  });
});

describe('clock', () => {
  it('sleeps between timers and wakes for an earlier timer or an animation', () => {
    vi.useFakeTimers();
    const frame = vi.spyOn(window, 'requestAnimationFrame');
    try {
      clock.paused = false;
      const seen: string[] = [];
      later(1000, () => seen.push('late'));
      vi.advanceTimersByTime(300);
      expect(frame.mock.calls.length).toBeLessThanOrEqual(1);
      later(100, () => seen.push('early'));
      vi.advanceTimersByTime(150);
      expect(seen).toEqual(['early']);
      wake(() => {
        seen.push('frame');
        return false;
      });
      vi.advanceTimersByTime(50);
      expect(seen).toEqual(['early', 'frame']);
      clock.paused = true;
      const paused = clock.now;
      vi.advanceTimersByTime(2000);
      expect(clock.now).toBe(paused);
      clock.paused = false;
      vi.advanceTimersByTime(400);
      expect(seen).toEqual(['early', 'frame']);
      vi.advanceTimersByTime(160);
      expect(seen).toEqual(['early', 'frame', 'late']);
      expect(clock.busy).toBe(false);
    } finally {
      clock.paused = true;
      frame.mockRestore();
      vi.useRealTimers();
    }
  });
  it('runs timers in time order on the shared clock', () => {
    const seen: string[] = [];
    later(50, () => seen.push('b'));
    later(10, () => seen.push('a'));
    advance(0.02);
    expect(seen).toEqual(['a']);
    advance(0.05);
    expect(seen).toEqual(['a', 'b']);
  });
  it('drops a frame callback once it reports idle, until woken again', () => {
    let n = 0;
    const fn = (): boolean => ++n < 3;
    wake(fn);
    for (let i = 0; i < 5; i++) advance(0.016);
    expect(n).toBe(3);
    wake(fn);
    advance(0.016);
    expect(n).toBe(4);
    sleep(fn);
    advance(0.016);
    expect(n).toBe(4);
  });
  it('drops a frame callback or timer that throws and keeps everything else running', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let frames = 0;
    let timers = 0;
    const broken = (): boolean => {
      throw new Error('broken effect');
    };
    wake(broken);
    wake(() => ++frames < 3);
    later(0, () => {
      throw new Error('broken timer');
    });
    later(0, () => timers++);
    // a throw out of advance() would leave the rAF loop dead for the whole page
    expect(() => {
      advance(0.016);
    }).not.toThrow();
    advance(0.016);
    advance(0.016);
    expect([frames, timers]).toEqual([3, 1]);
    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
  it('reports busy while something is pending', () => {
    run(3);
    expect(clock.busy).toBe(false);
    later(10, () => undefined);
    expect(clock.busy).toBe(true);
  });
});

describe('math', () => {
  it('is deterministic under a seed', () => {
    setSeed(42);
    const a = [rnd(), rnd(5), rnd(2, 3)];
    setSeed(42);
    expect([rnd(), rnd(5), rnd(2, 3)]).toEqual(a);
    expect(a[2]).toBeGreaterThanOrEqual(2);
    expect(a[2]).toBeLessThan(3);
  });
  it('eases and clamps', () => {
    expect([clamp(-1), clamp(2), clamp(5, 0, 10)]).toEqual([0, 1, 5]);
    expect(lerp(10, 20, 0.5)).toBe(15);
    for (const f of [easeIn, easeOut, easeBack]) expect([f(0), f(1)].map((v) => Math.round(v * 1e6) / 1e6)).toEqual([0, 1]);
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => easeBack(i / 49)))).toBeGreaterThan(1);
  });
});

describe('effects', () => {
  it('skips idle canvas contexts and clears the last dirty frame', () => {
    const canvas = document.createElement('canvas');
    const layer = createLayer(canvas);
    const contexts = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    contexts.mockClear();
    spawn(0.1, () => undefined);
    run(0.2);
    const idle = contexts.mock.contexts.includes(canvas);
    contexts.mockClear();
    spawn(0.025, () => undefined, layer);
    run(0.2);
    removeLayer(layer);
    expect(idle).toBe(false);
    expect(contexts.mock.contexts.filter((c) => c === canvas)).toHaveLength(2);
  });
  it('isolates a throwing draw callback and restores its canvas state', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const good = vi.fn();
    const bad = spawn(0.5, () => {
      throw new Error('bad draw');
    });
    spawn(0.1, good);
    run(1);
    error.mockRestore();
    expect(bad.dead).toBe(true);
    expect(good).toHaveBeenCalled();
    expect(calls.filter((c) => c === 'restore')).toHaveLength(calls.filter((c) => c === 'save').length);
    expect(liveEffects()).toBe(0);
    expect(clock.busy).toBe(false);
  });
  it('letters in the lettering ink, not the text color, so a dark theme keeps SFX dark', () => {
    const root = document.documentElement.style;
    root.setProperty('--m-ink', '#f1edff');
    root.setProperty('--m-fx-ink', '#1d1a4a');
    try {
      expect(palette().ink).toBe('#1d1a4a');
    } finally {
      root.removeProperty('--m-ink');
      root.removeProperty('--m-fx-ink');
    }
  });

  const all = [
    () => {
      puff(10, 10);
    },
    () => {
      burst(10, 10);
    },
    () => {
      shards(10, 10);
    },
    () => {
      splash(10, 10);
    },
    () => {
      slash(10, 10);
    },
    () => {
      speedLines(10, 10);
    },
    () => {
      ticks(10, 10);
    },
    () => {
      wobble(10, 10, { dir: -1 });
    },
    () => {
      sparkle(10, 10);
    },
    () => {
      sfx('don', 10, 10, { style: 'hollow' });
    },
    () => {
      sfx('custom!', 10, 10, { style: 'dotted' });
    },
  ];
  it.each(all.map((f, i) => [i, f]))('effect #%i draws and then dies', (_i, f) => {
    f();
    expect(liveEffects()).toBeGreaterThan(0);
    run(0.2);
    expect(calls.length).toBeGreaterThan(0);
    run(2);
    expect(liveEffects()).toBe(0);
  });
  it('creates one shared fixed canvas over the page, hidden from assistive tech', () => {
    puff(0, 0);
    const c = document.querySelectorAll('canvas.m-fx');
    expect(c).toHaveLength(1);
    expect(c[0]?.getAttribute('aria-hidden')).toBe('true');
  });
  it('draws nothing when the user prefers reduced motion', () => {
    const spy = vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    vi.resetModules();
    return import('../src/core/fx.ts').then((fresh) => {
      fresh.burst(0, 0);
      fresh.puff(0, 0);
      expect(fresh.liveEffects()).toBe(0);
      spy.mockRestore();
    });
  });
  it('bakes each word once', () => {
    expect(paintWord('ドン!', 'solid', '#000')).toBe(paintWord('ドン!', 'solid', '#000'));
    expect(paintWord('ドン!', 'solid', '#000')).not.toBe(paintWord('ドン!', 'hollow', '#000'));
  });
  it('keeps a bounded number of baked words, so ever-new text (a score) does not grow memory', () => {
    const first = paintWord('+0', 'solid', '#000');
    for (let i = 1; i <= 200; i++) paintWord(`+${String(i)}`, 'solid', '#000');
    expect(paintWord('+0', 'solid', '#000')).not.toBe(first);
  });
  it('does not keep a word baked while its webfont is still loading', () => {
    let ready = false;
    const load = vi.fn(() => Promise.resolve([]));
    Object.defineProperty(document, 'fonts', { configurable: true, value: { check: () => ready, load } });
    try {
      const early = paintWord('БАХ!', 'solid', '#000');
      expect(load).toHaveBeenCalled();
      ready = true;
      const late = paintWord('БАХ!', 'solid', '#000');
      expect(late).not.toBe(early);
      expect(paintWord('БАХ!', 'solid', '#000')).toBe(late);
    } finally {
      Reflect.deleteProperty(document, 'fonts');
    }
  });
});
