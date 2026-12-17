import { calm, palette, spawn } from './fx';
import { TAU, clamp, easeIn } from './math';
import { Spring } from './spring';

/** Built-in sound-effect words. Any string works too. */
export const WORDS = { don: 'ドン!', kachi: 'カチッ', zuza: 'ズザッ', pon: 'ポン', gogo: 'ゴゴゴ', shu: 'シュッ' } as const;
export type Word = keyof typeof WORDS;
/** solid: ink letters with a white edge. hollow: white letters with an ink edge. dotted: screentone letters. */
export type SfxStyle = 'solid' | 'hollow' | 'dotted';

// "M Udar" (vue-manga-ui/font.css) draws Latin and Cyrillic; kana falls through to "Dela Gothic One" when the page loads it (the docs do).
// shortcut: otherwise relies on a system CJK font (present on macOS, Windows, most Linux desktops); ship a subset webfont if a target lacks one
const FONT = '"M Udar","Dela Gothic One","Hiragino Sans","Hiragino Kaku Gothic ProN","Yu Gothic","Meiryo","Noto Sans JP","Noto Sans CJK JP",sans-serif';
const BASE = 96;
const baked = new Map<string, HTMLCanvasElement>();

/** Paint a word once per text, style and color; on screen it then costs one drawImage a frame. */
export function paintWord(text: string, style: SfxStyle, ink: string): HTMLCanvasElement {
  const key = `${text}|${style}|${ink}`;
  const hit = baked.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  if (!g) return c;
  const font = `italic 900 ${String(BASE)}px ${FONT}`;
  g.font = font;
  const edge = BASE * 0.2;
  const pad = edge + BASE * 0.25;
  c.width = Math.ceil(g.measureText(text).width + pad * 2 + BASE * 0.3);
  c.height = Math.ceil(BASE * 1.25 + pad * 2);
  g.font = font;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.transform(1, 0, -0.18, 1, pad + BASE * 0.2, c.height / 2);
  g.lineWidth = edge;
  g.strokeStyle = style === 'solid' ? '#ffffff' : ink;
  g.strokeText(text, 0, 0);
  if (style === 'dotted') {
    const t = document.createElement('canvas');
    t.width = 14;
    t.height = 14;
    const tg = t.getContext('2d');
    if (tg) {
      tg.fillStyle = '#ffffff';
      tg.fillRect(0, 0, 14, 14);
      tg.fillStyle = ink;
      tg.beginPath();
      for (const [px, py] of [[0, 0], [14, 0], [0, 14], [14, 14], [7, 7]] as const) {
        tg.moveTo(px + 3.4, py);
        tg.arc(px, py, 3.4, 0, TAU);
      }
      tg.fill();
    }
    g.fillStyle = g.createPattern(t, 'repeat') ?? ink;
  } else g.fillStyle = style === 'hollow' ? '#ffffff' : ink;
  g.fillText(text, 0, 0);
  // a webfont still loading paints a fallback: use it this once, bake for good once the font is in
  const fonts = 'fonts' in document ? document.fonts : undefined;
  if (fonts && !fonts.check(font, text)) void fonts.load(font, text);
  else {
    // ever-new text (a score) would grow this for good; a refill costs one repaint per word
    if (baked.size >= 64) baked.clear();
    baked.set(key, c);
  }
  return c;
}

export interface SfxOptions {
  /** Letter height in px. */
  size?: number;
  rot?: number;
  life?: number;
  style?: SfxStyle;
}
/** A sound-effect word lands a size too big, shivers while it stays and pops away. */
export function sfx(word: Word | (string & {}), x: number, y: number, { size = 48, rot = -0.14, life = 0.95, style = 'solid' }: SfxOptions = {}): void {
  if (calm()) return;
  const text = word in WORDS ? WORDS[word as Word] : word;
  const c = paintWord(text, style, palette().ink);
  const s = new Spring(0.2, 520, 17);
  s.to = 1;
  const k0 = size / BASE;
  let last = 0;
  spawn(life, (g, k, t) => {
    const sc = s.step(t - last) * (1 - easeIn(clamp((k - 0.86) / 0.14))) * k0;
    last = t;
    g.translate(x + Math.sin(t * 31) * 0.8, y + Math.cos(t * 27) * 0.8);
    g.rotate(rot + Math.sin(t * 6) * 0.03);
    g.drawImage(c, (-c.width / 2) * sc, (-c.height / 2) * sc, c.width * sc, c.height * sc);
  });
}
