export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Ease out cubic. */
export const easeOut = (t: number): number => 1 - (1 - t) ** 3;
/** Ease in cubic. */
export const easeIn = (t: number): number => t * t * t;
/** Ease out with overshoot. */
export const easeBack = (t: number): number => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;

let seed: number | null = null;
/** Make every effect deterministic (visual tests). Pass `null` to go back to Math.random. */
export function setSeed(s: number | null): void {
  seed = s;
}
function random(): number {
  if (seed === null) return Math.random();
  // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
/** `rnd(a)` is in [0, a); `rnd(a, b)` is in [a, b). */
export const rnd = (a = 1, b?: number): number => (b === undefined ? random() * a : a + random() * (b - a));
