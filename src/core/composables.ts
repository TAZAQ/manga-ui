import { onBeforeUnmount, onMounted, shallowRef, type Ref, type ShallowRef } from 'vue';
import { sleep, wake } from './clock.ts';
import { createLayer, removeLayer, type Layer } from './fx.ts';
import { Spring } from './spring.ts';

/** Run `step` on the shared clock while it returns true. Call the returned function to start it again. */
export function useFrame(step: (dt: number) => boolean): () => void {
  onBeforeUnmount(() => {
    sleep(step);
  });
  return () => {
    wake(step);
  };
}

/** A canvas inside the component, behind it, that effects can be drawn on. */
export function useBackLayer(canvas: Readonly<Ref<HTMLCanvasElement | null>>): ShallowRef<Layer | undefined> {
  const layer = shallowRef<Layer>();
  onMounted(() => {
    if (canvas.value) layer.value = createLayer(canvas.value);
  });
  onBeforeUnmount(() => {
    if (layer.value) removeLayer(layer.value);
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
