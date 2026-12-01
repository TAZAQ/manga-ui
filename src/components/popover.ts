import { onBeforeUnmount, ref, type Ref } from 'vue';
import { useFrame } from '../core/composables';
import { at, calm, puff, speedLines, type Point } from '../core/fx';
import { rnd } from '../core/math';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';

const GAP = 8;
/** Seconds the reveal (`--m-reveal` 0 → 1) takes. */
const WAVE = 0.5;

/** The sheet flies in: speed lines streak off its sides, シュッ. */
function whoosh(box: Point, above: boolean): void {
  for (const side of [-1, 1]) speedLines(box.x + (side * box.w) / 2 + side * 14, box.y, { n: 9, dir: side < 0 ? Math.PI : 0, len: 84, spread: box.h * 0.42, life: 0.36 });
  sfx('shu', box.x + box.w / 2 + 56, box.y + (above ? 1 : -1) * box.h * 0.18, { size: 30, rot: 0.12 });
}

/** The sheet goes up in smoke: puffs cover where it was and drift up and apart like steam, ボフッ. */
function vanish(box: Point): void {
  const cols = Math.max(2, Math.round(box.w / 80));
  const rows = Math.max(2, Math.round(box.h / 80));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const fx = (c + 0.5) / cols - 0.5;
      const fy = (r + 0.5) / rows - 0.5;
      puff(box.x + fx * box.w + rnd(-10, 10), box.y + fy * box.h + rnd(-10, 10), { n: 6, size: rnd(24, 34), vx: fx * 130, vy: rnd(-45, -25) + fy * 40, life: rnd(0.42, 0.58) });
    }
  }
  for (let i = 0; i < 4; i++) puff(box.x + rnd(-0.4, 0.4) * box.w, box.y - box.h / 2, { n: 4, size: rnd(10, 15), vy: -100, life: 0.7 });
  sfx('ボフッ', box.x, box.y, { size: 40, rot: -0.1, life: 0.7 });
}

/**
 * A `popover="auto"` element opened under `anchor`: the browser puts it on the top layer (no clipping by
 * `overflow`), closes it on Escape and on a click outside. This places it below the anchor, or above when the
 * viewport has no room below, keeps it inside the viewport and follows scrolling while open.
 *
 * It is a manga panel: opening throws speed lines and シュッ, closing (by any route: a pick, Escape, a click
 * outside) leaves a cloud of smoke where it was, ボフッ. Opening also drives two CSS variables on the element: `--m-pop`, a spring 0 → 1 with overshoot,
 * and `--m-reveal`, a straight 0 → 1 over half a second; `--m-flip` is 1 when it opened above the anchor. With
 * reduced motion both start at 1.
 */
export function usePopover(
  anchor: Readonly<Ref<HTMLElement | null>>,
  pop: Readonly<Ref<HTMLElement | null>>,
  onClose: () => void = () => undefined,
): { open: Ref<boolean>; above: Ref<boolean>; show: () => Point | undefined; hide: () => void } {
  const open = ref(false);
  const above = ref(false);
  const spring = new Spring(1, 230, 15);
  let reveal = 1;

  const paint = (): void => {
    pop.value?.style.setProperty('--m-pop', String(spring.x));
    pop.value?.style.setProperty('--m-reveal', String(reveal));
  };
  const wakeUp = useFrame((dt) => {
    spring.step(dt);
    reveal = Math.min(1, reveal + dt / WAVE);
    paint();
    return !(spring.settled && reveal >= 1);
  });

  const place = (): void => {
    const a = anchor.value?.getBoundingClientRect();
    const p = pop.value;
    if (!a || !p) return;
    const { offsetWidth: w, offsetHeight: h } = p;
    above.value = a.bottom + GAP + h > innerHeight && a.top - GAP - h >= 0;
    p.style.top = `${String(above.value ? a.top - GAP - h : a.bottom + GAP)}px`;
    p.style.left = `${String(Math.max(GAP, Math.min(a.left, document.documentElement.clientWidth - w - GAP)))}px`;
    p.style.setProperty('--m-flip', above.value ? '1' : '0');
  };
  const listen = (on: boolean): void => {
    const f = on ? addEventListener : removeEventListener;
    f('scroll', place, { capture: true, passive: true });
    f('resize', place, { passive: true });
  };
  let last: Point | undefined;
  // still on screen here, so this is where the smoke goes
  const closing = (e: Event): void => {
    if ((e as ToggleEvent).newState === 'closed' && pop.value) last = at(pop.value);
  };
  const toggled = (e: Event): void => {
    open.value = (e as ToggleEvent).newState === 'open';
    listen(open.value);
    if (open.value) return;
    if (last) vanish(last);
    last = undefined;
    onClose();
  };

  /** Open it; returns where it lands (page coordinates, before the entrance shrinks it) for effects to aim at. */
  const show = (): Point | undefined => {
    const p = pop.value;
    if (!p || open.value) return undefined;
    p.addEventListener('beforetoggle', closing);
    p.addEventListener('toggle', toggled);
    p.showPopover();
    spring.set(1);
    reveal = 1;
    paint();
    place();
    const box = at(p);
    if (!calm()) {
      spring.set(0);
      spring.to = 1;
      reveal = 0;
      paint();
      wakeUp();
    }
    whoosh(box, above.value);
    return box;
  };
  const hide = (): void => {
    if (open.value) pop.value?.hidePopover();
  };
  onBeforeUnmount(() => {
    listen(false);
  });
  return { open, above, show, hide };
}
