/** A drawn glyph as it ends up in the font: closed polygons in font units, plus its advance. */
export interface Shape {
  readonly gid: number;
  readonly advance: number;
  readonly contours: readonly (readonly { x: number; y: number }[])[];
}

const ROW = 20; // scanline step, font units
const FROM = -160;
const TO = 900;

/** Left and right ink edge on each scanline (NaN where the glyph has no ink). */
function profile(s: Shape): { left: number[]; right: number[] } {
  const left: number[] = [];
  const right: number[] = [];
  for (let y = FROM; y <= TO; y += ROW) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const c of s.contours) {
      for (let i = 0; i < c.length; i++) {
        const a = c[i];
        const b = c[(i + 1) % c.length];
        if (!a || !b || (a.y > y) === (b.y > y)) continue;
        const x = a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y);
        lo = Math.min(lo, x);
        hi = Math.max(hi, x);
      }
    }
    left.push(lo === Infinity ? NaN : lo);
    right.push(hi === -Infinity ? NaN : hi);
  }
  return { left, right };
}

/**
 * Optical kerning from the outlines: on every scanline both glyphs ink, measure the white between them;
 * blend the narrowest gap with the average (capped, so open sides don't dominate) and pull the pair to the
 * density of two straight stems (`target`). Never closer than `floor` × target on any line. Pairs under
 * 20 units (0.02 em) are dropped: invisible, and they would double the file.
 */
export function autoKern(shapes: readonly Shape[], target: number, floor = 0.45, most = 150): Map<string, number> {
  const prof = new Map(shapes.map((s) => [s.gid, profile(s)]));
  const out = new Map<string, number>();
  for (const l of shapes) {
    const pl = prof.get(l.gid);
    for (const r of shapes) {
      const pr = prof.get(r.gid);
      if (!pl || !pr) continue;
      const gaps: number[] = [];
      pl.right.forEach((edge, i) => {
        const start = pr.left[i] ?? NaN;
        if (!Number.isNaN(edge) && !Number.isNaN(start)) gaps.push(l.advance - edge + start);
      });
      if (gaps.length < 3) continue; // a single shared line (a dot beside a dot) is not a reason to move
      const min = Math.min(...gaps);
      const avg = gaps.reduce((s, g) => s + Math.min(g, 2 * target), 0) / gaps.length;
      const wanted = target - (0.6 * min + 0.4 * avg);
      const k = Math.round(Math.max(Math.min(wanted, 0), floor * target - min, -most));
      if (Math.abs(k) >= 20) out.set(`${String(l.gid)},${String(r.gid)}`, k);
    }
  }
  return out;
}

/** Big-endian byte writer for the few tables built by hand. */
class Bytes {
  private readonly b: number[] = [];
  get at(): number {
    return this.b.length;
  }
  u16(...xs: number[]): this {
    for (const x of xs) this.b.push((x >> 8) & 0xff, x & 0xff);
    return this;
  }
  tag(t: string): this {
    for (const c of t) this.b.push(c.charCodeAt(0));
    return this;
  }
  /** patch a 16-bit offset written earlier as a placeholder */
  set16(pos: number, x: number): void {
    if (x > 0xffff) throw new Error(`GPOS offset ${String(x)} overflows 16 bits`);
    this.b[pos] = (x >> 8) & 0xff;
    this.b[pos + 1] = x & 0xff;
  }
  bytes(): Uint8Array {
    return Uint8Array.from(this.b);
  }
}

/**
 * A GPOS table with one 'kern' lookup: pair adjustment, format 1 (glyph pairs, x-advance of the first glyph).
 * Not the legacy 'kern' table: the OpenType sanitizer in Chrome and Firefox drops that one from CFF fonts.
 */
export function gposTable(pairs: ReadonlyMap<string, number>): Uint8Array {
  const byFirst = new Map<number, { second: number; v: number }[]>();
  for (const [key, v] of pairs) {
    const [a = 0, second = 0] = key.split(',').map(Number);
    byFirst.set(a, [...(byFirst.get(a) ?? []), { second, v }]);
  }
  const firsts = [...byFirst.keys()].sort((x, y) => x - y);

  const g = new Bytes();
  g.u16(1, 0, 10, 0, 0); // version 1.0, then offsets to ScriptList, FeatureList, LookupList
  // ScriptList: DFLT, cyrl and latn share one Script whose default LangSys turns on feature 0
  const scripts = ['DFLT', 'cyrl', 'latn'];
  g.u16(scripts.length); // ScriptList starts at 10, right after the header
  for (const t of scripts) g.tag(t).u16(2 + scripts.length * 6);
  g.u16(4, 0); // Script: default LangSys right after, no other languages
  g.u16(0, 0xffff, 1, 0); // LangSys: no reordering, no required feature, one feature: index 0
  const featureList = g.at;
  g.set16(6, featureList);
  g.u16(1).tag('kern').u16(8); // one FeatureRecord
  g.u16(0, 1, 0); // Feature: no params, one lookup: index 0
  const lookupList = g.at;
  g.set16(8, lookupList);
  g.u16(1, 4); // one Lookup, right after
  g.u16(2, 0, 1, 8); // Lookup: type 2 (pair adjustment), no flags, one subtable, right after
  const sub = g.at;
  g.u16(1, 0, 0x0004, 0, firsts.length); // PairPos format 1; coverage offset patched below; x-advance on the first glyph only
  const setOffsets = g.at;
  g.u16(...firsts.map(() => 0)); // pair-set offsets, patched as each set is written
  firsts.forEach((a, i) => {
    g.set16(setOffsets + i * 2, g.at - sub);
    const list = (byFirst.get(a) ?? []).sort((x, y) => x.second - y.second);
    g.u16(list.length);
    for (const { second, v } of list) g.u16(second, v & 0xffff);
  });
  g.set16(sub + 2, g.at - sub);
  g.u16(1, firsts.length, ...firsts); // Coverage format 1, same order as the pair sets
  return g.bytes();
}
