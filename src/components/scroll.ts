/*
 * The page under a modal stays put without touching its overflow: overflow:hidden on the root drops the scrollbar
 * (or scrollbar-gutter reserves one the page did not have), and the whole page jumps sideways.
 */
let locks = 0;
let x = 0;
let y = 0;

/** True when something from `t` up to its dialog, the dialog included, can scroll itself (a tall dialog, a textarea). */
function inScroller(t: Element): boolean {
  for (let e: Element | null = t; e; e = e.tagName === 'DIALOG' ? null : e.parentElement) {
    const s = getComputedStyle(e);
    if ((e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(s.overflowY)) || (e.scrollWidth > e.clientWidth + 1 && /auto|scroll/.test(s.overflowX))) return true;
  }
  return false;
}
// wheel and touch stop here, before the browser scrolls; a scroller inside the dialog keeps them (overscroll-behavior holds its edge)
const hold = (e: Event): void => {
  if (!(e.target instanceof Element) || !inScroller(e.target)) e.preventDefault();
};
// keys (Space, PageDown, arrows) and a dragged scrollbar: put the page back before it paints
const keep = (): void => {
  if (scrollX !== x || scrollY !== y) scrollTo(x, y);
};

/** Holds the page's scroll position until the returned function runs. Nested modals share one lock. */
export function lockScroll(): () => void {
  if (locks++ === 0) {
    x = scrollX;
    y = scrollY;
    addEventListener('wheel', hold, { passive: false });
    addEventListener('touchmove', hold, { passive: false });
    addEventListener('scroll', keep);
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    if (--locks > 0) return;
    removeEventListener('wheel', hold);
    removeEventListener('touchmove', hold);
    removeEventListener('scroll', keep);
  };
}
