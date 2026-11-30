// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { parse } from 'opentype.js/dist/opentype.mjs';
import { FILE, buildFont, charMap } from '../scripts/font/build.ts';

const dir = join(import.meta.dirname, '..', 'font');
const built = buildFont();
const font = parse(built.woff.buffer);

describe('M Udar font', () => {
  it('font/ is up to date with the skeletons (run `npm run font`)', () => {
    expect(Buffer.compare(readFileSync(join(dir, FILE)), built.woff)).toBe(0);
    expect(readFileSync(join(dir, 'm-udar.css'), 'utf8')).toBe(built.css);
  });

  it('builds the same bytes whatever the clock says', () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(0);
      const a = buildFont().woff;
      vi.setSystemTime(Date.UTC(2031, 0, 1));
      expect(Buffer.compare(a, buildFont().woff)).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('draws every Russian and English capital, digit and the punctuation SFX need', () => {
    const want = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.,:;…-–—\'"«»„“”()/+=%№*#@&';
    const missing = Array.from(want).filter((ch) => {
      const g = font.charToGlyph(ch);
      return g.index === 0 || g.path.commands.length === 0;
    });
    expect(missing).toEqual([]);
  });

  it('draws lowercase as the capitals', () => {
    for (const ch of 'абвгдеёжзийклмнопрстуфхцчшщъыьэюяabcdefghijklmnopqrstuvwxyz') {
      expect(font.charToGlyph(ch).index, ch).toBe(font.charToGlyph(ch.toUpperCase()).index);
    }
  });

  it('keeps every glyph inside the vertical metrics', () => {
    for (const [ch] of charMap()) {
      const box = font.charToGlyph(ch).getBoundingBox();
      expect(box.y2, ch).toBeLessThanOrEqual(font.ascender);
      expect(box.y1, ch).toBeGreaterThanOrEqual(font.descender);
    }
  });

  it('kerns from the outlines: open shapes tuck in, straight stems stay put', () => {
    const k = (pair: string): number => font.getKerningValue(font.charToGlyph(pair.charAt(0)), font.charToGlyph(pair.charAt(1)));
    for (const pair of ['ТА', 'ГА', 'AV', 'LT', 'Г.', 'УА']) expect(k(pair), pair).toBeLessThan(-60);
    for (const pair of ['НН', 'ОО', 'НО', 'ИП']) expect(k(pair), pair).toBe(0);
  });

  it('centers each letter in its advance, so a lone glyph sits centered in a round button', () => {
    const mid = 347; // half the cap height: the slant pivots here
    const slant = Math.tan((12 * Math.PI) / 180);
    for (const ch of ['?', 'Н', 'О', '!', 'A', 'Г']) {
      const g = font.charToGlyph(ch);
      // undo the slant around mid-cap height: the upright glyph's box should sit in the middle of the advance
      const xs = g.path.commands.flatMap((c) => ('x' in c ? [c.x - (c.y - mid) * slant] : []));
      const center = (Math.min(...xs) + Math.max(...xs)) / 2;
      expect(Math.abs(center - (g.advanceWidth ?? 0) / 2), ch).toBeLessThan(12);
    }
  });

  it('claims exactly the characters it draws in unicode-range', () => {
    const ranges = (/unicode-range: ([^;]+);/.exec(built.css)?.[1] ?? '').split(', ').map((r) => {
      const [a = '', b = a] = r.slice(2).split('-');
      return [parseInt(a, 16), parseInt(b, 16)] as const;
    });
    const claimed = (cp: number): boolean => ranges.some(([a, b]) => cp >= a && cp <= b);
    for (let cp = 0x20; cp <= 0x2200; cp++) {
      const drawn = font.charToGlyph(String.fromCodePoint(cp)).index !== 0;
      expect(claimed(cp), `U+${cp.toString(16)}`).toBe(drawn);
    }
  });
});
