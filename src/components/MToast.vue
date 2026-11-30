<script setup lang="ts">
/**
 * A notification that streaks in as a smear, lands in dust with ズザッ, wobbles and leaves by shrinking.
 * Place it where toasts should appear and call `show('Saved')`. It is a polite live region.
 */
import { ref } from 'vue';
import { later } from '../core/clock';
import { useFrame } from '../core/composables';
import { at, puff, speedLines, wobble } from '../core/fx';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';
import type { ToastExpose } from './expose';

defineOptions({ name: 'MToast' });

const props = withDefaults(
  defineProps<{
    /** Seconds the toast stays; 0 keeps it until `hide()`. */
    duration?: number;
  }>(),
  { duration: 2.6 },
);

const root = ref<HTMLElement | null>(null);
const card = ref<HTMLElement | null>(null);
const message = ref('');
const open = ref(false);
const x = new Spring(1, 260, 16);
const size = new Spring(1, 380, 20);
const style = ref({ '--x': '1', '--sx': '1', '--sc': '1' });
let landed = true;
let seq = 0;

const wakeUp = useFrame((dt) => {
  const px = x.step(dt);
  const sc = Math.max(0, size.step(dt));
  // the spring overshoots past 0; clamping makes it slam to a stop instead of poking out to the right
  style.value = { '--x': Math.max(0, px).toFixed(4), '--sx': String(1 + Math.min(1.2, Math.abs(x.v) * 0.18)), '--sc': sc.toFixed(4) };
  if (!landed && px < 0.03 && root.value && card.value) {
    landed = true;
    // where the card comes to rest: the wrapper is never transformed and centers the card; the card itself is still smeared
    const c = { ...at(root.value), w: card.value.offsetWidth, h: card.value.offsetHeight };
    puff(c.x - c.w / 2, c.y + c.h / 2, { size: 9, n: 4, vx: -30, vy: -12, life: 0.7 });
    puff(c.x + c.w / 2, c.y + c.h / 2, { size: 9, n: 4, vx: 30, vy: -12, life: 0.7 });
    wobble(c.x + c.w / 2 + 6, c.y, { dir: 1, r: 12 });
    sfx('zuza', c.x + c.w / 2 - 10, c.y - c.h / 2 - 16, { size: 30, style: 'dotted', rot: -0.12 });
  }
  if (size.settled && size.to === 0 && open.value) open.value = false;
  return !(x.settled && size.settled);
});

/** Show `text`. Showing again while open replaces the text and restarts the timer. */
function show(text: string): void {
  const run = ++seq;
  message.value = text;
  open.value = true;
  x.set(1);
  x.to = 0;
  size.set(1);
  landed = false;
  wakeUp();
  later(0, () => {
    if (!card.value) return;
    const c = at(card.value, 0, 0.5);
    speedLines(c.x - 40, c.y, { n: 6, dir: Math.PI, len: 50, spread: c.h / 2 });
  });
  if (props.duration > 0)
    later(props.duration * 1000, () => {
      if (run === seq) hide();
    });
}
/** Shrink away now. */
function hide(): void {
  seq++;
  size.to = 0;
  wakeUp();
}

defineExpose({ show, hide } satisfies ToastExpose);
</script>

<template>
  <div ref="root" class="m-control m-toast" role="status" aria-live="polite">
    <div v-show="open" ref="card" class="card" :style="style">{{ message }}</div>
  </div>
</template>

<style scoped>
.m-toast {
  display: flex;
  justify-content: center;
  min-height: 1px;
}
.card {
  padding: 12px 22px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: var(--m-r);
  background: var(--m-card);
  box-shadow: var(--m-sh);
  font: var(--m-font-display);
  font-size: 17px;
  /* it flies in from the left: overflow past the left edge never makes the page scroll sideways */
  transform-origin: right center;
  transform: translateX(calc(var(--x) * -120vw)) scale(var(--sc)) scaleX(var(--sx));
}
</style>
