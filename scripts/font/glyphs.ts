/**
 * Skeletons of "M Udar", the kit's caps-only display face. This file is the font's source:
 * edit a skeleton, run `npm run font`, commit `font/`. `tests/font.test.ts` fails while `font/` is stale.
 *
 * Grid: cap height 0..100, y grows down (0 = cap top, 100 = baseline at the stroke's center).
 * Each stroke is a center line, stroked W wide with square ends and mitered corners, then slanted.
 */

export type Pt = readonly [number, number];
export interface Stroke {
  readonly p: readonly Pt[];
  /** a ring, like О */
  readonly closed?: boolean;
  /** width when not W: diacritics and the asterisk are lighter */
  readonly w?: number;
}
export interface Skeleton {
  readonly strokes: readonly Stroke[];
  /** square dots, by center */
  readonly dots?: readonly Pt[];
  /** dot side when not DOT */
  readonly dot?: number;
}

export const W = 24;
export const DOT = 26;
/** superellipse exponent of every round: 2 is an ellipse, higher gets squarer */
const ROUND = 3.2;
const D2R = Math.PI / 180;
/** dots sit on the baseline: their bottom meets the bottom of the strokes */
const ON_BASE = 100 + W / 2 - DOT / 2;

/** Superellipse arc in degrees, y down: 0 right, 90 bottom, 180 left, 270 top. Either direction. */
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Pt[] {
  const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 4));
  const out: Pt[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = (a0 + ((a1 - a0) * i) / steps) * D2R;
    const c = Math.cos(a);
    const s = Math.sin(a);
    out.push([cx + rx * Math.sign(c) * Math.abs(c) ** (2 / ROUND), cy + ry * Math.sign(s) * Math.abs(s) ** (2 / ROUND)]);
  }
  return out;
}
const line = (...p: Pt[]): Stroke => ({ p });
const curve = (p: Pt[], w?: number): Stroke => (w === undefined ? { p } : { p, w });
const ring = (cx: number, cy: number, rx: number, ry: number): Stroke => ({ p: arc(cx, cy, rx, ry, -90, 270), closed: true });
/** a bowl from a stem at x = stem, bulging right (depth > 0 around x0) between two heights */
const bowl = (stem: number, top: number, bot: number, x0: number, depth: number): Stroke =>
  curve([[stem, top], ...arc(x0, (top + bot) / 2, depth, (bot - top) / 2, -90, 90), [stem, bot]]);
const comma = (x: number, y: number): Stroke => line([x + 4, y], [x + 4, y + 12], [x - 8, y + 34]);
const strokes = (...s: Stroke[]): Skeleton => ({ strokes: s });

const E = strokes(line([56, 0], [0, 0], [0, 100], [56, 100]), line([0, 50], [46, 50]));
const I_ = strokes(line([0, 0], [0, 100], [64, 0], [64, 100]));
const ZE = strokes(curve([[0, 0], ...arc(20, 23.5, 26, 23.5, -90, 90), [18, 47]]), curve([[18, 47], ...arc(22, 73.5, 30, 26.5, -90, 90), [0, 100]]));
const O = strokes(ring(32, 50, 32, 50));

export const GLYPHS: Readonly<Record<string, Skeleton>> = {
  // ── Cyrillic
  'А': strokes(line([0, 100], [34, 0], [68, 100]), line([15, 66], [53, 66])),
  'Б': strokes(line([58, 0], [0, 0], [0, 100]), bowl(0, 44, 100, 24, 28)),
  'В': strokes(line([0, 100], [0, 0]), bowl(0, 0, 47, 20, 24), bowl(0, 47, 100, 22, 28)),
  'Г': strokes(line([0, 100], [0, 0], [56, 0])),
  'Д': strokes(line([6, 100], [18, 0], [60, 0], [60, 100]), line([-8, 124], [-8, 100], [74, 100], [74, 124])),
  'Е': E,
  'Ё': { ...E, dots: [[12, -30], [44, -30]], dot: 20 },
  'Ж': strokes(line([50, 0], [50, 100]), line([0, 0], [26, 50], [0, 100]), line([26, 50], [74, 50]), line([100, 0], [74, 50], [100, 100])),
  'З': ZE,
  'И': I_,
  'Й': strokes(...I_.strokes, curve([[12, -38], [20, -26], [44, -26], [52, -38]], 14)),
  'К': strokes(line([0, 0], [0, 100]), line([60, 0], [24, 50], [60, 100]), line([0, 50], [24, 50])),
  'Л': strokes(line([-2, 100], [16, 0], [60, 0], [60, 100])),
  'М': strokes(line([0, 100], [0, 0], [38, 60], [76, 0], [76, 100])),
  'Н': strokes(line([0, 0], [0, 100]), line([64, 0], [64, 100]), line([0, 50], [64, 50])),
  'О': O,
  'П': strokes(line([0, 100], [0, 0], [60, 0], [60, 100])),
  'Р': strokes(line([0, 100], [0, 0]), bowl(0, 0, 56, 22, 28)),
  'С': strokes(curve(arc(32, 50, 32, 50, 40, 320))),
  'Т': strokes(line([0, 0], [64, 0]), line([32, 0], [32, 100])),
  'У': strokes(line([0, 0], [33, 60]), line([66, 0], [24, 100], [4, 100])),
  'Ф': strokes(ring(40, 50, 40, 32), line([40, 0], [40, 100])),
  'Х': strokes(line([0, 0], [64, 100]), line([64, 0], [0, 100])),
  'Ц': strokes(line([0, 0], [0, 100], [76, 100], [76, 124]), line([60, 0], [60, 100])),
  'Ч': strokes(line([0, 0], [0, 50], [60, 50]), line([60, 0], [60, 100])),
  'Ш': strokes(line([0, 0], [0, 100], [92, 100], [92, 0]), line([46, 0], [46, 100])),
  'Щ': strokes(line([0, 0], [0, 100], [108, 100], [108, 124]), line([46, 0], [46, 100]), line([92, 0], [92, 100])),
  'Ъ': strokes(line([0, 0], [16, 0], [16, 100]), bowl(16, 44, 100, 38, 28)),
  'Ы': strokes(line([0, 0], [0, 100]), bowl(0, 44, 100, 20, 28), line([82, 0], [82, 100])),
  'Ь': strokes(line([0, 0], [0, 100]), bowl(0, 44, 100, 22, 28)),
  'Э': strokes(curve(arc(32, 50, 32, 50, 140, -140)), line([20, 50], [56, 50])),
  'Ю': strokes(line([0, 0], [0, 100]), line([0, 50], [26, 50]), ring(56, 50, 30, 50)),
  'Я': strokes(line([56, 100], [56, 0]), curve([[56, 0], ...arc(30, 28, 28, 28, 270, 90), [56, 56]]), line([28, 56], [0, 100])),
  // ── Latin (A B C E H K M O P T X share the Cyrillic shapes, see ALIASES)
  'D': strokes(line([0, 0], [0, 100]), curve([[0, 0], ...arc(22, 50, 40, 50, -90, 90), [0, 100]])),
  'F': strokes(line([56, 0], [0, 0], [0, 100]), line([0, 50], [44, 50])),
  'G': strokes(curve([[34, 56], ...arc(32, 50, 32, 50, 10, 320)])),
  'I': strokes(line([0, 0], [0, 100])),
  'J': strokes(curve([[44, 0], ...arc(22, 72, 22, 28, 0, 180)])),
  'L': strokes(line([0, 0], [0, 100], [54, 100])),
  'N': strokes(line([0, 100], [0, 0], [64, 100], [64, 0])),
  'Q': strokes(...O.strokes, line([38, 76], [70, 116])),
  'R': strokes(line([0, 100], [0, 0]), bowl(0, 0, 56, 22, 28), line([26, 56], [58, 100])),
  'S': strokes(curve([...arc(30, 25, 30, 25, -20, -270), ...arc(32, 75, 32, 25, -90, 160)])),
  'U': strokes(curve([[0, 0], ...arc(32, 68, 32, 32, 180, 0), [64, 0]])),
  'V': strokes(line([0, 0], [32, 100], [64, 0])),
  'W': strokes(line([0, 0], [22, 100], [46, 34], [70, 100], [92, 0])),
  'Y': strokes(line([0, 0], [32, 52], [64, 0]), line([32, 52], [32, 100])),
  'Z': strokes(line([0, 0], [62, 0], [0, 100], [62, 100])),
  // ── digits
  '0': strokes(ring(28, 50, 28, 50)),
  '1': strokes(line([2, 18], [26, 0], [26, 100])),
  '2': strokes(curve([...arc(30, 28, 30, 28, 190, 360), [0, 100], [62, 100]])),
  '3': ZE,
  '4': strokes(line([46, 100], [46, 0], [0, 66], [64, 66])),
  '5': strokes(curve([[58, 0], [2, 0], [2, 44], ...arc(28, 72, 30, 28, -90, 90), [0, 100]])),
  '6': strokes(ring(32, 70, 32, 30), curve([[0, 70], ...arc(32, 36, 32, 36, 180, 310)])),
  '7': strokes(line([0, 0], [62, 0], [20, 100])),
  '8': strokes(ring(32, 24, 26, 24), ring(32, 74, 32, 26)),
  '9': strokes(ring(32, 30, 32, 30), curve([[64, 30], ...arc(32, 64, 32, 36, 0, 130)])),
  // ── punctuation
  '!': { strokes: [line([0, 0], [0, 62])], dots: [[0, ON_BASE]] },
  '?': { strokes: [curve([...arc(28, 22, 28, 22, 190, 450), [28, 62]])], dots: [[28, ON_BASE]] },
  '.': { strokes: [], dots: [[0, ON_BASE]] },
  ',': strokes(comma(0, 92)),
  ':': { strokes: [], dots: [[0, 44], [0, ON_BASE]] },
  ';': { strokes: [comma(0, 92)], dots: [[0, 44]] },
  '…': { strokes: [], dots: [[0, ON_BASE], [34, ON_BASE], [68, ON_BASE]] },
  '-': strokes(line([0, 52], [28, 52])),
  '–': strokes(line([0, 52], [50, 52])),
  '—': strokes(line([0, 52], [92, 52])),
  "'": strokes(line([0, 0], [0, 24])),
  '"': strokes(line([0, 0], [0, 24]), line([30, 0], [30, 24])),
  '«': strokes(line([24, 30], [2, 56], [24, 82]), line([56, 30], [34, 56], [56, 82])),
  '»': strokes(line([0, 30], [22, 56], [0, 82]), line([32, 30], [54, 56], [32, 82])),
  '„': strokes(comma(0, 92), comma(32, 92)),
  '“': strokes(line([12, -6], [0, 10], [0, 24]), line([44, -6], [32, 10], [32, 24])),
  '”': strokes(comma(0, 0), comma(32, 0)),
  '(': strokes(curve(arc(30, 50, 26, 62, 115, 245))),
  ')': strokes(curve(arc(0, 50, 26, 62, 65, -65))),
  '/': strokes(line([44, -8], [0, 108])),
  '+': strokes(line([0, 52], [52, 52]), line([26, 26], [26, 78])),
  '=': strokes(line([0, 34], [52, 34]), line([0, 72], [52, 72])),
  '%': { strokes: [curve([[62, -6], [10, 106]], 20)], dots: [[0, 16], [72, 84]], dot: 30 },
  '№': strokes(line([0, 100], [0, 0], [52, 100], [52, 0]), { ...ring(86, 26, 13, 17), w: 12 }, curve([[72, 62], [100, 62]], 12)),
  '#': strokes(...[16, 50].map((x) => curve([[x, 4], [x, 96]], 16)), ...[32, 68].map((y) => curve([[-2, y], [68, y]], 16))),
  '@': strokes(
    { ...ring(42, 54, 15, 19), w: 16 },
    curve([[58, 34], [58, 68], [72, 72], ...arc(44, 52, 42, 50, -5, -300)], 16),
  ),
  '&': strokes(curve([[66, 102], [18, 42], ...arc(32, 20, 18, 22, 150, 420), ...arc(30, 74, 28, 26, 200, -25), [64, 54]], 20)),
  '*': strokes(curve([[22, 0], [22, 40]], 14), curve([[4, 10], [40, 30]], 14), curve([[4, 30], [40, 10]], 14)),
};

/** Extra characters drawn by an existing glyph. Lowercase always maps to the capital. */
export const ALIASES: Readonly<Record<string, string>> = {
  A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', 'І': 'I',
};
