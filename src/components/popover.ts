import { onBeforeUnmount, ref, type Ref } from 'vue';
import { useFrame } from '../core/composables';
import { at, calm, type Point } from '../core/fx';
import { Spring } from '../core/spring';

const GAP = 8;
/** Seconds the reveal (`--m-reveal` 0 → 1) takes. */
const WAVE = 0.5;

/**
 * A `popover="auto"` element opened under `anchor`: the browser puts it on the top layer (no clipping by
 * `overflow`), closes it on Escape and on a click outside. This places it below the anchor, or above when the
 * viewport has no room below, keeps it inside the viewport and follows scrolling while open.
 *
 * Opening drives two CSS variables on the element for its entrance: `--m-pop`, a spring 0 → 1 with overshoot,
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
  const toggled = (e: Event): void => {
    open.value = (e as ToggleEvent).newState === 'open';
    listen(open.value);
    if (!open.value) onClose();
  };

  /** Open it; returns where it lands (page coordinates, before the entrance shrinks it) for effects to aim at. */
  const show = (): Point | undefined => {
    const p = pop.value;
    if (!p || open.value) return undefined;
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
