import { onBeforeUnmount, ref, type Ref } from 'vue';

const GAP = 8;

/**
 * A `popover="auto"` element opened under `anchor`: the browser puts it on the top layer (no clipping by
 * `overflow`), closes it on Escape and on a click outside. This places it below the anchor, or above when the
 * viewport has no room below, keeps it inside the viewport and follows scrolling while open.
 */
export function usePopover(
  anchor: Readonly<Ref<HTMLElement | null>>,
  pop: Readonly<Ref<HTMLElement | null>>,
  onClose: () => void = () => undefined,
): { open: Ref<boolean>; show: () => void; hide: () => void; place: () => void } {
  const open = ref(false);

  const place = (): void => {
    const a = anchor.value?.getBoundingClientRect();
    const p = pop.value;
    if (!a || !p) return;
    const { offsetWidth: w, offsetHeight: h } = p;
    const below = a.bottom + GAP + h <= innerHeight || a.top - GAP - h < 0;
    p.style.top = `${String(below ? a.bottom + GAP : a.top - GAP - h)}px`;
    p.style.left = `${String(Math.max(GAP, Math.min(a.left, document.documentElement.clientWidth - w - GAP)))}px`;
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

  const show = (): void => {
    const p = pop.value;
    if (!p || open.value) return;
    p.addEventListener('toggle', toggled);
    p.showPopover();
    place();
  };
  const hide = (): void => {
    if (open.value) pop.value?.hidePopover();
  };
  onBeforeUnmount(() => {
    listen(false);
  });
  return { open, show, hide, place };
}
