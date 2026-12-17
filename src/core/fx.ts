import { wake } from './clock';
import { TAU, clamp, easeBack, easeIn, easeOut, lerp, rnd } from './math';

/** Colors effects are drawn with. Read from the `--m-fx-*` CSS variables on `<html>` when an effect starts. */
export interface Palette {
  fill: string;
  shade: string;
  line: string;
  accent: string;
  ink: string;
}
export type Draw = (g: CanvasRenderingContext2D, k: number, t: number) => void;
export interface Effect {
  t: number;
  life: number;
  draw: Draw;
  dead: boolean;
}
/** A canvas effects are drawn on. The front layer covers the page; a back layer sits inside a component, behind it. */
export interface Layer {
  canvas: HTMLCanvasElement | null;
  live: Effect[];
  dirty: boolean;
}
export interface Point {
  x: number;
  y: number;
  w: number;
  h: number;
}

const front: Layer = { canvas: null, live: [], dirty: false };
const layers = new Set<Layer>([front]);
let dpr = 1;
let motionQuery: MediaQueryList | null = null;

/** True when the user asked for reduced motion: effects are skipped, springs and state changes stay. */
export function calm(): boolean {
  if (typeof matchMedia === 'undefined') return true;
  motionQuery ??= matchMedia('(prefers-reduced-motion: reduce)');
  return motionQuery.matches;
}

export function palette(): Palette {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string): string => s.getPropertyValue(name).trim() || fallback;
  return {
    fill: v('--m-fx-fill', '#ffffff'),
    shade: v('--m-fx-shade', '#b8b3ff'),
    line: v('--m-fx-line', '#5a4fd8'),
    accent: v('--m-acc', '#ff5fa8'),
    ink: v('--m-fx-ink', '#1d1a4a'),
  };
}

function resize(): void {
  dpr = Math.min(2.5, devicePixelRatio || 1);
  if (front.canvas) {
    front.canvas.width = innerWidth * dpr;
    front.canvas.height = innerHeight * dpr;
  }
}

function ensureFront(): void {
  if (front.canvas) return;
  const c = document.createElement('canvas');
  c.className = 'm-fx';
  c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;margin:0;border:0;padding:0;background:none;overflow:visible;pointer-events:none;z-index:2147483000';
  document.body.append(c);
  // a manual popover sits on the top layer, so effects draw over modal dialogs too (raiseFront keeps it over a newer one)
  if ('showPopover' in c) {
    c.popover = 'manual';
    c.showPopover();
  }
  front.canvas = c;
  addEventListener('resize', resize);
  resize();
}

/** Put the front layer back on top of the top layer: call it right after opening a modal dialog, or its effects draw under the dialog. */
export function raiseFront(): void {
  const c = front.canvas;
  if (c?.popover !== 'manual') return;
  c.hidePopover();
  c.showPopover();
}

/** Register a canvas inside a component as a back layer. Call `removeLayer` on unmount. */
export function createLayer(canvas: HTMLCanvasElement): Layer {
  const L: Layer = { canvas, live: [], dirty: false };
  layers.add(L);
  return L;
}
export function removeLayer(L: Layer): void {
  layers.delete(L);
}

function tick(dt: number): boolean {
  let busy = false;
  for (const L of layers) {
    if (!L.live.length && !L.dirty) continue;
    const c = L.canvas;
    const g = c?.getContext('2d');
    if (!c || !g) continue;
    let ox = scrollX;
    let oy = scrollY;
    if (L !== front) {
      // keep a back layer's pixels matched to where it sits
      const r = c.getBoundingClientRect();
      const w = Math.round(r.width * dpr);
      const h = Math.round(r.height * dpr);
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
      ox += r.left;
      oy += r.top;
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, c.width / dpr, c.height / dpr);
    g.translate(-ox, -oy);
    g.lineJoin = g.lineCap = 'round';
    L.live = L.live.filter((p) => !p.dead && (p.t += dt) < p.life);
    for (const p of L.live) {
      g.save();
      try {
        p.draw(g, p.t / p.life, p.t);
      } catch (error) {
        p.dead = true;
        console.error(error);
      } finally {
        g.restore();
      }
    }
    L.dirty = L.live.length > 0;
    busy ||= L.dirty;
  }
  return busy;
}

/** Start an effect that lives `life` seconds. `draw` gets the context, progress 0..1 and seconds elapsed. Coordinates are page coordinates. */
export function spawn(life: number, draw: Draw, layer: Layer = front): Effect {
  const p: Effect = { t: 0, life, draw, dead: false };
  if (calm()) return p;
  if (layer === front) ensureFront();
  layer.live.push(p);
  wake(tick);
  return p;
}

/** Live effect count on every layer (tests). */
export function liveEffects(): number {
  let n = 0;
  for (const L of layers) n += L.live.length;
  return n;
}

/** Page coordinates of a point on an element: fx/fy are fractions of its box. */
export function at(el: Element, fx = 0.5, fy = 0.5): Point {
  const b = el.getBoundingClientRect();
  return { x: b.left + scrollX + b.width * fx, y: b.top + scrollY + b.height * fy, w: b.width, h: b.height };
}

// ───────── drawing primitives ─────────

/** Circles drawn as one shape: outline, shadow tone, then the light side slid up and to the left. */
function blob(g: CanvasRenderingContext2D, P: Palette, cs: [number, number, number][], lw: number, deep: number, arcs: boolean): void {
  const u = new Path2D();
  for (const [x, y, r] of cs) {
    if (r <= 0.3) continue;
    u.moveTo(x + r, y);
    u.arc(x, y, r, 0, TAU);
  }
  g.save();
  g.lineWidth = lw * 2;
  g.strokeStyle = P.line;
  g.stroke(u);
  g.restore();
  g.save();
  g.clip(u);
  g.fillStyle = P.shade;
  g.fillRect(-1e5, -1e5, 2e5, 2e5);
  const r0 = cs[0]?.[2] ?? 8;
  g.translate(r0 * 0.1 * deep, -r0 * 0.26 * deep);
  g.fillStyle = P.fill;
  g.fill(u);
  if (arcs) {
    // the cumulus lines inside the cloud
    g.strokeStyle = P.line;
    g.lineWidth = lw * 0.75;
    g.beginPath();
    for (const [x, y, r] of cs) {
      if (r <= 3) continue;
      g.moveTo(x + Math.cos(-2.7) * r, y + Math.sin(-2.7) * r);
      g.arc(x, y, r, -2.7, -0.5);
    }
    g.stroke();
  }
  g.restore();
}

/** A path drawn two-tone: outline, shade, and the fill slid up-left by `off`. */
function shape(g: CanvasRenderingContext2D, P: Palette, path: Path2D, lw: number, off: number, fill = P.fill): void {
  g.save();
  g.lineWidth = lw * 2;
  g.strokeStyle = P.line;
  g.stroke(path);
  g.restore();
  g.save();
  g.clip(path);
  g.fillStyle = P.shade;
  g.fillRect(-1e5, -1e5, 2e5, 2e5);
  g.translate(-off * 0.7, -off);
  g.fillStyle = fill;
  g.fill(path);
  g.restore();
}

// ───────── effects ─────────

export interface PuffOptions {
  n?: number;
  size?: number;
  vx?: number;
  vy?: number;
  life?: number;
  layer?: Layer;
}
/** A puff of smoke: lobes swell with a little overshoot, roll, drift and shrink away. */
export function puff(x: number, y: number, { n = 5, size = 13, vx = 0, vy = -18, life = 0.8, layer }: PuffOptions = {}): void {
  const P = palette();
  const lobes = [{ a: 0, d: 0, r: size, ph: 0, sp: 1 }];
  for (let i = 0; i < n; i++) lobes.push({ a: (i / n) * TAU + rnd(0.6), d: rnd(0.25, 0.9) * size, r: rnd(0.55, 1) * size, ph: rnd(TAU), sp: rnd(0.6, 1.3) });
  spawn(
    life,
    (g, k, t) => {
      const grow = easeBack(clamp(t / 0.22));
      const die = 1 - easeIn(clamp((k - 0.55) / 0.45));
      const e = easeOut(k);
      const px = x + vx * e * life;
      const py = y + vy * e * life;
      const spread = 0.5 + e * 0.9;
      blob(
        g,
        P,
        lobes.map((l) => [
          px + Math.cos(l.a + t * 0.9 * l.sp) * l.d * spread,
          py + Math.sin(l.a + t * 0.9 * l.sp) * l.d * spread - e * 5 * l.sp,
          l.r * grow * die * (1 + Math.sin(t * 9 + l.ph) * 0.05),
        ]),
        1.5,
        1.5,
        size > 6.5,
      );
    },
    layer,
  );
}

export interface BurstOptions {
  r?: number;
  spikes?: number;
  life?: number;
  layer?: Layer;
}
/** The impact: accent needles, a star in the shade tone and a white star on top; it leaves by its points hollowing out. */
export function burst(x: number, y: number, { r = 44, spikes = 13, life = 0.34, layer }: BurstOptions = {}): void {
  const P = palette();
  const jag = Array.from({ length: spikes * 2 }, (_, i) => (i % 2 ? rnd(0.34, 0.5) : rnd(0.75, 1.15)));
  const rot = rnd(TAU);
  const pins = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * TAU + rnd(0.5), l: rnd(1.25, 1.75), w: rnd(0.03, 0.055) }));
  const star = (R: number, turn: number, inner: number): Path2D => {
    const p = new Path2D();
    jag.forEach((m, i) => {
      const a = rot + turn + (i / jag.length) * TAU;
      const rr = R * (i % 2 ? m * inner : m);
      if (i) p.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else p.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    });
    p.closePath();
    return p;
  };
  spawn(
    life,
    (g, k) => {
      const R = r * easeOut(clamp(k / 0.3));
      const hollow = 1 + easeIn(clamp((k - 0.35) / 0.65)) * 1.3;
      const r0 = R * 0.6 * Math.min(1.9, hollow);
      g.fillStyle = P.accent;
      g.beginPath();
      for (const n of pins) {
        const l = R * n.l;
        if (l <= r0) continue;
        g.moveTo(x + Math.cos(n.a - n.w) * r0, y + Math.sin(n.a - n.w) * r0);
        g.lineTo(x + Math.cos(n.a) * l, y + Math.sin(n.a) * l);
        g.lineTo(x + Math.cos(n.a + n.w) * r0, y + Math.sin(n.a + n.w) * r0);
      }
      g.fill();
      const big = star(R * 1.16, 0.19, hollow);
      g.fillStyle = P.shade;
      g.fill(big);
      g.strokeStyle = P.line;
      g.lineWidth = 1.2;
      g.stroke(big);
      shape(g, P, star(R * 0.84, 0, hollow), 1.4, 3);
    },
    layer,
  );
}

export interface ShardsOptions {
  n?: number;
  speed?: number;
  size?: number;
  life?: number;
  dir?: number;
  arc?: number;
  grav?: number;
}
/** Crystal chips: faceted shards that fly out, tumble and fall. */
export function shards(x: number, y: number, { n = 7, speed = 190, size = 5, life = 0.75, dir = -Math.PI / 2, arc = Math.PI, grav = 420 }: ShardsOptions = {}): void {
  const P = palette();
  for (let i = 0; i < n; i++) {
    const a = dir + rnd(-arc, arc) / 2;
    const v = speed * rnd(0.5, 1.15);
    const s = size * rnd(0.6, 1.4);
    const spin = rnd(-7, 7);
    const pts = [
      [-1.4, 0.1],
      [-0.6, -0.7],
      [1.2, -0.45],
      [1.5, 0.15],
      [0.4, 0.75],
    ].map(([u = 0, w = 0]) => [u * rnd(0.8, 1.2), w * rnd(0.8, 1.2)] as const);
    spawn(life * rnd(0.7, 1), (g, k, t) => {
      const sc = s * (1 - easeIn(clamp((k - 0.6) / 0.4)));
      g.translate(x + Math.cos(a) * v * t, y + Math.sin(a) * v * t + grav * t * t);
      g.rotate(spin * t + a);
      const p = new Path2D();
      pts.forEach(([u, w], q) => {
        if (q) p.lineTo(u * sc, w * sc);
        else p.moveTo(u * sc, w * sc);
      });
      p.closePath();
      shape(g, P, p, 1.1, sc * 0.45);
    });
  }
}

export interface SplashOptions {
  w?: number;
  h?: number;
  life?: number;
}
/** A splash crown: tongues rise out of a line and fall back with foam on their tips, drops fly. */
export function splash(x: number, y: number, { w = 34, h = 26, life = 0.7 }: SplashOptions = {}): void {
  const P = palette();
  const n = 7;
  const tongues = Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1) - 0.5;
    return { u, h: h * rnd(0.55, 1.1) * (1 - Math.abs(u) * 0.7), lean: rnd(-0.4, 0.4), d: rnd(0, 0.14) };
  });
  spawn(life, (g, k) => {
    const p = new Path2D();
    const tips: [number, number, number][] = [];
    p.moveTo(x - w * 0.62, y);
    for (const s of tongues) {
      const kk = clamp((k - s.d) / 0.8);
      const up = Math.sin(kk * Math.PI) * s.h * (1 - kk * 0.25);
      const bx = x + s.u * w;
      const half = (w / n) * 0.62;
      const tx = bx + (s.u * 1.6 + s.lean) * up * 0.5;
      tips.push([tx, y - up, up]);
      p.quadraticCurveTo(bx - half, y - up * 0.25, tx, y - up);
      p.quadraticCurveTo(bx + half * 0.5, y - up * 0.3, bx + half, y);
    }
    p.lineTo(x + w * 0.62, y);
    p.closePath();
    g.lineWidth = 2.8;
    g.strokeStyle = P.line;
    g.stroke(p);
    g.fillStyle = P.shade;
    g.fill(p);
    g.clip(p);
    g.fillStyle = P.fill;
    for (const [tx, ty, up] of tips) {
      if (up <= 4) continue;
      g.beginPath();
      g.ellipse(tx, ty + up * 0.2, up * 0.2 + 1.4, up * 0.34, 0, 0, TAU);
      g.fill();
    }
  });
  for (let i = 0; i < 7; i++) {
    // drops are teardrops, pointed the way they came from
    const a = -Math.PI / 2 + rnd(-1.1, 1.1);
    const v = rnd(100, 210);
    const r0 = rnd(2, 4);
    spawn(life * rnd(0.8, 1.15), (g, k, t) => {
      const r = r0 * (1 - easeIn(clamp((k - 0.6) / 0.4)));
      if (r <= 0.5) return;
      g.translate(x + Math.cos(a) * v * t, y - 6 + Math.sin(a) * v * t + 520 * t * t);
      g.rotate(Math.atan2(Math.sin(a) * v + 1040 * t, Math.cos(a) * v));
      const d = new Path2D();
      d.moveTo(-r * 2.6, 0);
      d.quadraticCurveTo(-r * 0.6, -r * 1.05, r * 0.5, -r * 0.9);
      d.arc(r * 0.4, 0, r * 0.95, -1.4, 1.4);
      d.quadraticCurveTo(-r * 0.6, r * 1.05, -r * 2.6, 0);
      shape(g, P, d, 1, r * 0.5);
    });
  }
}

export interface SlashOptions {
  len?: number;
  ang?: number;
  life?: number;
  thick?: number;
}
/** A slash: a crescent whose head races ahead and whose tail catches up. */
export function slash(x: number, y: number, { len = 110, ang = -0.5, life = 0.42, thick = 15 }: SlashOptions = {}): void {
  const P = palette();
  const R = len * 0.9;
  const cx = x - Math.cos(ang - Math.PI / 2) * R * 0.86;
  const cy = y - Math.sin(ang - Math.PI / 2) * R * 0.86;
  const a0 = ang - Math.PI / 2 - 0.62;
  const sweep = 1.24;
  spawn(life, (g, k) => {
    const head = easeOut(clamp(k / 0.42));
    const tail = easeIn(clamp((k - 0.22) / 0.78));
    if (head - tail < 0.01) return;
    const crescent = (T: number): Path2D => {
      const p = new Path2D();
      const N = 26;
      for (let i = 0; i <= N; i++) {
        const a = a0 + sweep * lerp(tail, head, i / N);
        if (i) p.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
        else p.moveTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      }
      for (let i = N; i >= 0; i--) {
        const q = i / N;
        const a = a0 + sweep * lerp(tail, head, q);
        const rr = R - T * Math.sin(q * Math.PI) ** 0.7;
        p.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      p.closePath();
      return p;
    };
    g.fillStyle = P.accent;
    g.fill(crescent(thick));
    g.fillStyle = P.fill;
    g.fill(crescent(thick * 0.42));
    g.strokeStyle = P.line;
    g.lineWidth = 1.3;
    g.stroke(crescent(thick));
  });
}

export interface LinesOptions {
  n?: number;
  dir?: number;
  len?: number;
  spread?: number;
  life?: number;
}
/** Speed lines: strokes that shoot out one way and thin away. */
export function speedLines(x: number, y: number, { n = 7, dir = Math.PI, len = 46, spread = 26, life = 0.3 }: LinesOptions = {}): void {
  const P = palette();
  for (let i = 0; i < n; i++) {
    const o = rnd(-spread, spread);
    const l = len * rnd(0.5, 1.3);
    const delay = rnd(0, 0.25);
    const w = rnd(1, 2.6);
    const px = x - Math.sin(dir) * o;
    const py = y + Math.cos(dir) * o;
    spawn(life, (g, k) => {
      const kk = clamp((k - delay) / (1 - delay));
      const a = easeOut(kk);
      const b = easeIn(kk);
      g.strokeStyle = P.line;
      g.lineWidth = w * (1 - b);
      g.beginPath();
      g.moveTo(px + Math.cos(dir) * l * b * 1.4, py + Math.sin(dir) * l * b * 1.4);
      g.lineTo(px + Math.cos(dir) * l * a * 1.4, py + Math.sin(dir) * l * a * 1.4);
      g.stroke();
    });
  }
}

export interface TicksOptions {
  n?: number;
  r?: number;
  len?: number;
  dir?: number;
  life?: number;
  fan?: number;
}
/** Accent ticks: little wedges that point at something and fly off it. */
export function ticks(x: number, y: number, { n = 3, r = 16, len = 9, dir = -0.9, life = 0.4, fan = 0.42 }: TicksOptions = {}): void {
  const P = palette();
  spawn(life, (g, k) => {
    const a = easeOut(clamp(k / 0.5));
    const b = easeIn(clamp((k - 0.4) / 0.6));
    g.fillStyle = P.accent;
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const an = dir + (i - (n - 1) / 2) * fan;
      const r0 = r + len * b * 1.25;
      const r1 = r + len * a * 1.25;
      const hw = 0.07 + 2.2 / (r1 + 8);
      if (r1 - r0 < 0.6) continue;
      g.moveTo(x + Math.cos(an) * r0, y + Math.sin(an) * r0);
      g.lineTo(x + Math.cos(an - hw) * r1, y + Math.sin(an - hw) * r1);
      g.lineTo(x + Math.cos(an + hw) * r1, y + Math.sin(an + hw) * r1);
      g.closePath();
    }
    g.fill();
  });
}

export interface WobbleOptions {
  dir?: 1 | -1;
  r?: number;
  life?: number;
}
/** Wobble marks: the two little arcs beside something that has just stopped. */
export function wobble(x: number, y: number, { dir = 1, r = 16, life = 0.45 }: WobbleOptions = {}): void {
  const P = palette();
  spawn(life, (g, k) => {
    g.strokeStyle = P.line;
    g.lineWidth = 2.2 * (1 - k);
    if (g.lineWidth < 0.2) return;
    g.beginPath();
    const c = dir > 0 ? 0 : Math.PI;
    for (const d of [0, 7]) {
      const rr = r + d + easeOut(k) * 8;
      g.moveTo(x - dir * r + Math.cos(c - 0.45) * rr, y + Math.sin(c - 0.45) * rr);
      g.arc(x - dir * r, y, rr, c - 0.45, c + 0.45);
    }
    g.stroke();
  });
}

export interface SparkleOptions {
  r?: number;
  life?: number;
}
/** A glint: a four-pointed sparkle that opens and closes. */
export function sparkle(x: number, y: number, { r = 9, life = 0.6 }: SparkleOptions = {}): void {
  const P = palette();
  spawn(life, (g, k, t) => {
    const s = r * Math.sin(k * Math.PI) ** 0.6;
    const q = s * 0.16;
    const p = new Path2D();
    g.translate(x, y);
    g.rotate(Math.sin(t * 3) * 0.2);
    p.moveTo(0, -s);
    p.quadraticCurveTo(q, -q, s * 0.7, 0);
    p.quadraticCurveTo(q, q, 0, s);
    p.quadraticCurveTo(-q, q, -s * 0.7, 0);
    p.quadraticCurveTo(-q, -q, 0, -s);
    g.fillStyle = P.fill;
    g.fill(p);
    g.strokeStyle = P.accent;
    g.lineWidth = 2;
    g.stroke(p);
  });
}
