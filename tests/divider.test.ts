import { describe, expect, it } from 'vitest';
import { LEAD, LEN, seedOf, stroke } from '../src/components/divider.ts';

/** Every x, y pair of a path. */
const points = (d: string): [number, number][] => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
/** Ink height at x: the spread of the path's y values near it. */
function thickness(d: string, x: number): number {
  const ys = points(d)
    .filter(([px]) => Math.abs(px - x) <= 2)
    .map(([, y]) => y);
  return Math.max(...ys) - Math.min(...ys);
}

describe('divider stroke', () => {
  it('is the same for the same seed and different for another', () => {
    expect(stroke(1).d).toBe(stroke(1).d);
    expect(stroke(1).d).not.toBe(stroke(2).d);
    expect(seedOf('v-0')).toBe(seedOf('v-0'));
    expect(seedOf('v-0')).not.toBe(seedOf('v-1'));
  });
  it('stays inside its box and its length', () => {
    for (const [len, flat] of [[LEN, false], [LEN, true], [LEAD, false]] as const) {
      const { h, d } = stroke(7, len, flat);
      expect(d).not.toMatch(/NaN|Infinity/);
      for (const [x, y] of points(d)) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(len);
        expect(y).toBeGreaterThan(-2);
        expect(y).toBeLessThan(h + 2);
      }
    }
  });
  it('swells toward the label, and keeps one width without one', () => {
    for (let seed = 1; seed < 6; seed++) {
      const labeled = stroke(seed).d;
      expect(thickness(labeled, 30)).toBeGreaterThan(thickness(labeled, 340) * 1.5);
      const flat = stroke(seed, LEN, true).d;
      expect(thickness(flat, 30) / thickness(flat, 340)).toBeGreaterThan(0.5);
      expect(thickness(flat, 30) / thickness(flat, 340)).toBeLessThan(2);
    }
  });
});
