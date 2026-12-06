// The rough ink stroke MDivider draws. Pure: a seed and a length in, svg path data out, so server and client
// render the same stroke and every divider on a page gets its own.

/** Length of a full stroke in svg units; the svg stretches it to whatever width the divider has. */
export const LEN = 400;
/** Length of the short stroke between the edge and a start or end label, in px (drawn 1:1). */
export const LEAD = 44;
/** Width of the stroke where it touches the label, in px. */
const THICK = 9;
/** How torn the edges are. */
const ROUGH = 1.2;
/** How much the bristles break up toward the tail. */
const DRY = 0.15;

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** Smooth 1D value noise over [0, 1], in [-1, 1], with `n` cells. */
function noise(seed: number, n: number): (x: number) => number {
  const r = rng(seed);
  const v = Array.from({ length: n + 2 }, () => r() * 2 - 1);
  return (x) => {
    const f = Math.min(Math.max(x, 0), 1) * n;
    const i = Math.floor(f);
    const t = f - i;
    const s = t * t * (3 - 2 * t);
    return (v[i] ?? 0) * (1 - s) + (v[i + 1] ?? 0) * s;
  };
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** A stable 32-bit seed from a string (a `useId()`), FNV-1a. */
export function seedOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

interface Edge {
  x: number;
  t: number;
  y0: number;
  y1: number;
}

/**
 * One stroke from x = 0 to `len`, in a box `h` high. Its head, at x = 0, is the end that touches the label: widest
 * there and rounded, thinning to a third toward the tail. `flat` (no label) keeps one width end to end.
 */
export function stroke(seed: number, len = LEN, flat = false): { h: number; d: string } {
  // noise runs over t in [0, 1]: scale its cells with the length so a short stroke keeps the same grain
  const k = (n: number): number => Math.max(2, Math.round((n * len) / LEN));
  const h = Math.ceil(THICK + 10);
  // edges: a slow swell plus a fine tooth, so a torn edge reads as paper grain and not as lumps
  const [n1, n2, n3, n4] = [noise(seed, k(18)), noise(seed + 3, k(150)), noise(seed + 1, k(18)), noise(seed + 4, k(150))];
  const wob = noise(seed + 2, k(3));
  const amp = ROUGH * (THICK * 0.1 + 0.5);
  const head = Math.min(0.08, (THICK * 0.9) / len);
  const edge: Edge[] = [];
  for (let x = 0; x <= len; x += 2) {
    const t = x / len;
    const cap = flat || t >= head ? 1 : Math.sqrt(1 - (1 - t / head) ** 2);
    const taper = (0.33 + 0.67 * (1 - t) ** 2.5) * (1 - smooth(0.97, 1, t));
    // flat: nothing to swell toward, so one width (between the head's and the tail's), eased at both ends
    const w = flat ? THICK * 0.55 * smooth(0, 0.015, t) * (1 - smooth(0.985, 1, t)) : THICK * cap * taper;
    const mid = h / 2 + wob(t) * 1.2;
    const grain = amp * (flat ? 1 : taper);
    edge.push({ x, t, y0: mid - w / 2 + (n1(t) * 0.6 + n2(t) * 0.5) * grain, y1: mid + w / 2 + (n3(t) * 0.6 + n4(t) * 0.5) * grain });
  }
  // dry brush: the stroke splits into bristle bands that break more and more toward the tail
  const f = (n: number): string => n.toFixed(1);
  const bands = Math.max(3, Math.round(THICK / 1.3));
  let d = '';
  for (let j = 0; j < bands; j++) {
    const gap = noise(seed + 10 + j, k(55));
    const outer = j === 0 || j === bands - 1 ? 1.3 : 0.75 + 0.4 * rng(seed + 50 + j)();
    const y = (e: Edge, q: number): number => e.y0 + (e.y1 - e.y0) * q;
    let run: Edge[] = [];
    const flush = (): void => {
      const x0 = run[0]?.x ?? 0;
      const x1 = run[run.length - 1]?.x ?? 0;
      if (run.length > 2) {
        // each bristle trace ends in a point, like a dry hair lifting off the paper; the stroke's two ends stay blunt
        const s = (x: number): number => Math.min(1, x0 === 0 ? 1 : (x - x0) / 7, (x1 - x) / 9 + (x1 >= len ? 1 : 0));
        const half = (e: Edge): number => ((y(e, (j + 1) / bands) - y(e, j / bands)) / 2 + 0.2) * s(e.x);
        const mid = (e: Edge): number => y(e, (j + 0.5) / bands);
        const up = run.map((e) => `${f(e.x)} ${f(mid(e) - half(e))}`);
        const down = run.toReversed().map((e) => `${f(e.x)} ${f(mid(e) + half(e))}`);
        d += `M${up.join(' L')} L${down.join(' L')}Z`;
      }
      run = [];
    };
    for (const e of edge) {
      const dryness = DRY * outer * (0.12 + 0.88 * smooth(0.2, 1, e.t));
      if (e.t < head * 2 || gap(e.t) > dryness * 2 - 1) run.push(e);
      else flush();
    }
    flush();
  }
  return { h, d };
}
