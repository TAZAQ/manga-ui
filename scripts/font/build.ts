import { deflateSync } from 'node:zlib';
import { EndType, FillRule, JoinType, inflatePathsD, unionD, type PathD, type PathsD } from 'clipper2-ts';
import { Font, Glyph, Path } from 'opentype.js/dist/opentype.mjs';
import { ALIASES, DOT, GLYPHS, W, type Pt, type Skeleton } from './glyphs.ts';
import { autoKern, gposTable, type Shape } from './kern.ts';

export const FAMILY = 'M Udar';
export const FILE = 'm-udar.woff';

const S = 5.6; // skeleton units → font units: cap height ≈ 694 of 1000
const BASE = 100 + W / 2; // skeleton y of the baseline: stroke bottoms sit on it
const TRACK = 6 * S;
const SPACE = 34 * S;
const SLANT = Math.tan((12 * Math.PI) / 180);
// the slant pivots at half the cap height, so each letter's middle stays over the middle of its advance:
// pivoting at the baseline pushed every letter 0.074 em right, and a lone glyph sat off-center in a round button
const PIVOT = (BASE - 50) * S;
const MITER = 2.2;
const CREATED = Date.UTC(2026, 10, 30) / 1000; // fixed, so a rebuild is byte-identical

const toFont = ([x, y]: Pt): { x: number; y: number } => ({ x: x * S, y: (BASE - y) * S });

/** Stroke every center line, add the dots, and merge everything into clean contours (holes keep opposite winding). */
export function outline(sk: Skeleton): PathsD {
  const parts: PathsD = [];
  for (const st of sk.strokes) {
    const pts: PathD = [];
    for (const p of st.p.map(toFont)) {
      const last = pts.at(-1);
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.01) pts.push(p);
    }
    if (st.closed) pts.pop();
    parts.push(...inflatePathsD([pts], ((st.w ?? W) * S) / 2, JoinType.Miter, st.closed ? EndType.Joined : EndType.Square, MITER));
  }
  const r = ((sk.dot ?? DOT) * S) / 2;
  for (const d of sk.dots ?? []) {
    const { x, y } = toFont(d);
    parts.push([{ x: x - r, y: y - r }, { x: x + r, y: y - r }, { x: x + r, y: y + r }, { x: x - r, y: y + r }]);
  }
  return unionD(parts, FillRule.NonZero);
}

const lower = (ch: string): string => ch.toLowerCase();
const uniq = (xs: string[]): string[] => [...new Set(xs)];

/** Every character the font draws, with the glyph key that draws it. */
export function charMap(): Map<string, string> {
  const map = new Map<string, string>();
  const add = (ch: string, key: string): void => {
    for (const c of uniq([ch, lower(ch)])) map.set(c, key);
  };
  for (const key of Object.keys(GLYPHS)) add(key, key);
  for (const [ch, key] of Object.entries(ALIASES)) add(ch, key);
  map.set(' ', ' ');
  map.set('\u00A0', ' ');
  return map;
}

/** Place the contours in the advance and slant them: these are the final outlines, in font units. */
const place = (paths: PathsD, dx: number): Shape['contours'] =>
  paths.map((c) => c.map((pt) => ({ x: Math.round(pt.x + dx + pt.y * SLANT), y: Math.round(pt.y) })));

function glyphPath(contours: Shape['contours']): Path {
  const p = new Path();
  for (const c of contours) {
    c.forEach(({ x, y }, i) => {
      if (i === 0) p.moveTo(x, y);
      else p.lineTo(x, y);
    });
    p.close();
  }
  return p;
}

const sum32 = (v: DataView, from: number, length: number): number => {
  let s = 0;
  for (let i = 0; i < length; i += 4) {
    let word = 0;
    for (let b = 0; b < 4; b++) word = (word << 8) | (i + b < length ? v.getUint8(from + i + b) : 0);
    s = (s + (word >>> 0)) >>> 0;
  }
  return s;
};

/**
 * Rewrite the sfnt with extra tables (opentype.js cannot write kerning) and a pinned head.modified
 * (opentype.js stamps the build time; it becomes head.created, so a rebuild is byte-identical). Checksums redone.
 */
export function assemble(otf: Uint8Array, extra: ReadonlyMap<string, Uint8Array>): Uint8Array {
  const v = new DataView(otf.buffer, otf.byteOffset, otf.byteLength);
  const tables = new Map<string, Uint8Array>();
  for (let i = 0; i < v.getUint16(4); i++) {
    const rec = 12 + i * 16;
    const at = v.getUint32(rec + 8);
    tables.set(String.fromCharCode(...otf.subarray(rec, rec + 4)), otf.slice(at, at + v.getUint32(rec + 12)));
  }
  for (const [tag, data] of extra) tables.set(tag, data);
  const head = tables.get('head');
  if (head) {
    head.copyWithin(28, 20, 28); // modified ← created
    new DataView(head.buffer).setUint32(8, 0); // checkSumAdjustment is left out of every sum
  }

  const tags = [...tables.keys()].sort();
  const n = tags.length;
  const pad4 = (x: number): number => (x + 3) & ~3;
  let size = 12 + n * 16;
  const at = tags.map((t) => {
    const a = size;
    size = pad4(size + (tables.get(t)?.length ?? 0));
    return a;
  });
  const out = new Uint8Array(size);
  const o = new DataView(out.buffer);
  const pow = 2 ** Math.floor(Math.log2(n));
  o.setUint32(0, v.getUint32(0));
  o.setUint16(4, n);
  o.setUint16(6, pow * 16);
  o.setUint16(8, Math.log2(pow));
  o.setUint16(10, n * 16 - pow * 16);
  let headAt = -1;
  tags.forEach((tag, i) => {
    const data = tables.get(tag) ?? new Uint8Array();
    const off = at[i] ?? 0;
    const rec = 12 + i * 16;
    for (let c = 0; c < 4; c++) o.setUint8(rec + c, tag.charCodeAt(c));
    out.set(data, off);
    o.setUint32(rec + 4, sum32(o, off, data.length));
    o.setUint32(rec + 8, off);
    o.setUint32(rec + 12, data.length);
    if (tag === 'head') headAt = off;
  });
  if (headAt >= 0) o.setUint32(headAt + 8, (0xb1b0afba - sum32(o, 0, size)) >>> 0);
  return out;
}

/** Wrap an OpenType font in WOFF 1.0: each table zlib-compressed, same data. */
export function toWoff(otf: Uint8Array): Uint8Array {
  const v = new DataView(otf.buffer, otf.byteOffset, otf.byteLength);
  const n = v.getUint16(4);
  const pad4 = (x: number): number => (x + 3) & ~3;
  const tables = Array.from({ length: n }, (_, i) => {
    const at = 12 + i * 16;
    const offset = v.getUint32(at + 8);
    const length = v.getUint32(at + 12);
    const data = otf.subarray(offset, offset + length);
    const packed = deflateSync(data, { level: 9 });
    return { tag: v.getUint32(at), sum: v.getUint32(at + 4), length, body: packed.length < length ? packed : data };
  }).sort((a, b) => a.tag - b.tag);

  let size = 44 + n * 20;
  const offsets = tables.map((t) => {
    const at = size;
    size = pad4(size + t.body.length);
    return at;
  });
  const out = new Uint8Array(size);
  const o = new DataView(out.buffer);
  o.setUint32(0, 0x774f4646); // 'wOFF'
  o.setUint32(4, v.getUint32(0)); // flavor
  o.setUint32(8, size);
  o.setUint16(12, n);
  o.setUint32(16, 12 + n * 16 + tables.reduce((s, t) => s + pad4(t.length), 0));
  o.setUint16(20, 1);
  tables.forEach((t, i) => {
    const at = 44 + i * 20;
    const off = offsets[i] ?? 0;
    o.setUint32(at, t.tag);
    o.setUint32(at + 4, off);
    o.setUint32(at + 8, t.body.length);
    o.setUint32(at + 12, t.length);
    o.setUint32(at + 16, t.sum);
    out.set(t.body, off);
  });
  return out;
}

/** CSS unicode-range for a set of characters, so pages only fetch the font for text it can draw. */
function unicodeRange(chars: Iterable<string>): string {
  const cps = [...new Set([...chars].map((c) => c.codePointAt(0) ?? 0))].sort((a, b) => a - b);
  const out: string[] = [];
  const hex = (x: number): string => x.toString(16).toUpperCase().padStart(4, '0');
  for (let i = 0; i < cps.length; ) {
    let j = i;
    while (j + 1 < cps.length && cps[j + 1] === (cps[j] ?? 0) + 1) j++;
    const a = cps[i] ?? 0;
    const b = cps[j] ?? 0;
    out.push(a === b ? `U+${hex(a)}` : `U+${hex(a)}-${hex(b)}`);
    i = j + 1;
  }
  return out.join(', ');
}

export function buildFont(): { woff: Uint8Array; css: string } {
  const chars = charMap();
  const codes = new Map<string, number[]>();
  for (const [ch, key] of chars) codes.set(key, [...(codes.get(key) ?? []), ch.codePointAt(0) ?? 0]);

  const glyphs = [
    new Glyph({ name: '.notdef', advanceWidth: 600, path: new Path() }),
    new Glyph({ name: 'space', unicode: 32, unicodes: codes.get(' ') ?? [32], advanceWidth: SPACE, path: new Path() }),
  ];
  const shapes: Shape[] = [];
  for (const [key, sk] of Object.entries(GLYPHS)) {
    const paths = outline(sk);
    const xs = paths.flat().map((p) => p.x);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const unicodes = codes.get(key) ?? [];
    const shape: Shape = { gid: glyphs.length, advance: Math.round(maxX - minX + TRACK), contours: place(paths, TRACK / 2 - minX - PIVOT * SLANT) };
    shapes.push(shape);
    glyphs.push(
      new Glyph({
        name: `uni${(key.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`,
        unicode: unicodes[0] ?? 0,
        unicodes,
        advanceWidth: shape.advance,
        path: glyphPath(shape.contours),
      }),
    );
  }

  const font = new Font({
    familyName: FAMILY,
    styleName: 'Italic',
    unitsPerEm: 1000,
    ascender: 900,
    descender: -250,
    glyphs,
    createdTimestamp: CREATED,
    license: 'MIT',
    description: 'Caps-only slanted display face of vue-manga-ui: Latin and Cyrillic, lowercase draws capitals.',
    version: '1.0',
  });
  // two straight stems side by side set the density every other pair is pulled to
  const gpos = gposTable(autoKern(shapes, TRACK));
  const woff = toWoff(assemble(new Uint8Array(font.toArrayBuffer()), new Map([['GPOS', gpos]])));

  const css = `/* Generated by scripts/build-font.ts from scripts/font/glyphs.ts. Edit the skeletons, not this file. */
/* Declared italic and 100-900 so the kit's "italic 800" display token uses it as drawn: no synthetic slant or bold. */
/* Caps only: lowercase draws capitals. Characters outside unicode-range fall through to the next font in the stack. */
@font-face {
  font-family: '${FAMILY}';
  src: url('./${FILE}') format('woff');
  font-style: italic;
  font-weight: 100 900;
  font-display: swap;
  unicode-range: ${unicodeRange(chars.keys())};
}
`;
  return { woff, css };
}
