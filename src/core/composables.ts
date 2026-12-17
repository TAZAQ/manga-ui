import { onBeforeUnmount, onMounted, shallowRef, type Ref, type ShallowRef } from 'vue';
import { sleep, wake } from './clock';
import { createLayer, removeLayer, type Layer } from './fx';
import { Spring } from './spring';

/** Run `step` on the shared clock while it returns true. Call the returned function to start it again. */
export function useFrame(step: (dt: number) => boolean): () => void {
  onBeforeUnmount(() => {
    sleep(step);
  });
  return () => {
    wake(step);
  };
}

/** The nearest ancestor that clips or scrolls along an axis; null when nothing does below the page. */
function clipper(c: Element, axis: 'overflowX' | 'overflowY'): Element | null {
  for (let e = c.parentElement; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e)[axis] !== 'visible') return e;
  return null;
}

/** A scrolling box's content size without the back layers in it, which would count themselves in. */
function contentSize(s: Element): [number, number] {
  const backs = [...s.querySelectorAll<HTMLElement>('canvas.m-back')];
  for (const b of backs) b.style.display = 'none';
  const size: [number, number] = [s.scrollWidth, s.scrollHeight];
  for (const b of backs) b.style.display = '';
  return size;
}

/**
 * The back layer reaches 160px past the control so bursts can leave it. Where that box would make something
 * scroll, it is cut at that thing's edge: the page sideways (near its right edge), or a scrolling box either way
 * (a dialog, a card with overflow: auto), which a drag would otherwise scroll. Behind overflow: clip it stays whole.
 * Drawing is unaffected: the engine maps effects through the canvas's real rectangle every frame.
 */
function fitLayer(c: HTMLCanvasElement): void {
  c.style.width = '';
  c.style.height = '';
  const r = c.getBoundingClientRect();
  const over = (axis: 'overflowX' | 'overflowY'): number => {
    const s = clipper(c, axis);
    // the page: only sideways, as a page grows down anyway
    if (!s) return axis === 'overflowX' ? r.right + scrollX - document.documentElement.clientWidth : 0;
    if (getComputedStyle(s)[axis] === 'clip') return 0;
    const [w, h] = contentSize(s);
    const b = s.getBoundingClientRect();
    return axis === 'overflowX' ? r.right - b.left - s.clientLeft + s.scrollLeft - w : r.bottom - b.top - s.clientTop + s.scrollTop - h;
  };
  const x = over('overflowX');
  const y = over('overflowY');
  if (x > 0) c.style.width = `${String(Math.max(0, c.offsetWidth - x))}px`;
  if (y > 0) c.style.height = `${String(Math.max(0, c.offsetHeight - y))}px`;
}

/** A canvas inside the component, behind it, that effects can be drawn on. */
export function useBackLayer(canvas: Readonly<Ref<HTMLCanvasElement | null>>): ShallowRef<Layer | undefined> {
  const layer = shallowRef<Layer>();
  // shortcut: refits on resize of the window or the control; a control moved by layout around it without resizing keeps its old cut until then
  let observer: ResizeObserver | undefined;
  const fit = (): void => {
    if (canvas.value) fitLayer(canvas.value);
  };
  onMounted(() => {
    const c = canvas.value;
    if (!c) return;
    layer.value = createLayer(c);
    fit();
    addEventListener('resize', fit, { passive: true });
    if (typeof ResizeObserver !== 'undefined' && c.parentElement) {
      observer = new ResizeObserver(fit);
      observer.observe(c.parentElement);
    }
  });
  onBeforeUnmount(() => {
    if (layer.value) removeLayer(layer.value);
    removeEventListener('resize', fit);
    observer?.disconnect();
  });
  return layer;
}

export interface Squash {
  /** Vertical scale; held low while pressed. */
  s: Spring;
  /** Uniform scale for pops. */
  pop: Spring;
  /** Rotation in degrees. */
  tilt: Spring;
  /** Start animating after you poke a spring by hand. */
  wake: () => void;
}
export interface SquashOptions {
  /** Vertical scale while pressed. */
  low?: number;
  /** How much wider it gets as it squashes. */
  wide?: number;
}
/** Squash flat while pressed, overshoot on release. Writes `transform` on the element. */
/** `opts` is read on every press and frame, so it can depend on props. */
export function useSquash(el: Readonly<Ref<HTMLElement | null>>, opts: () => SquashOptions = () => ({})): Squash {
  const s = new Spring(1, 520, 15);
  const pop = new Spring(1, 300, 12);
  const tilt = new Spring(0, 260, 10);
  const wakeUp = useFrame((dt) => {
    const y = s.step(dt);
    const p = pop.step(dt);
    const r = tilt.step(dt);
    const { wide = 0.55 } = opts();
    const still = s.settled && pop.settled && Math.abs(r) < 0.02 && Math.abs(tilt.v) < 0.02;
    if (el.value) el.value.style.transform = still ? '' : `rotate(${String(r)}deg) scale(${String((1 + (1 - y) * wide) * p)}, ${String(y * p)})`;
    return !still;
  });
  const down = (e: PointerEvent): void => {
    if (e.button !== 0 || (e.currentTarget as HTMLButtonElement | null)?.disabled) return;
    s.to = opts().low ?? 0.82;
    wakeUp();
  };
  const up = (): void => {
    s.to = 1;
    wakeUp();
  };
  onMounted(() => {
    const node = el.value;
    if (!node) return;
    node.addEventListener('pointerdown', down);
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) node.addEventListener(ev, up);
  });
  return { s, pop, tilt, wake: wakeUp };
}
