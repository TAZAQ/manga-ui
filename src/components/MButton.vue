<script setup lang="ts">
/**
 * A button that reacts like an anime impact frame. Press and it squashes flat; let go and it inverts for one frame,
 * a burst goes off behind it, clouds roll off the corners and ドン! lands. Call `done()` to land a check on it.
 * The secondary variant is a small squash and three wedges.
 */
import { computed, ref } from 'vue';
import { later } from '../core/clock';
import { useBackLayer, useFrame, useSquash } from '../core/composables';
import { at, burst, puff, shards, sparkle, speedLines, ticks, wobble } from '../core/fx';
import { rnd } from '../core/math';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';
import type { ButtonExpose } from './expose';

defineOptions({ name: 'MButton', inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** `primary` throws the full impact; `secondary` is the quiet one. */
    variant?: 'primary' | 'secondary';
    /** Disables the button: no press, no effects. */
    disabled?: boolean;
    /** Native button type. */
    type?: 'button' | 'submit' | 'reset';
  }>(),
  { variant: 'primary', disabled: false, type: 'button' },
);
defineSlots<{
  /** Button label. */
  default?: () => unknown;
}>();

const btn = ref<HTMLButtonElement | null>(null);
const back = ref<HTMLCanvasElement | null>(null);
const primary = computed(() => props.variant === 'primary');
const inverted = ref(false);
const layer = useBackLayer(back);
const sq = useSquash(btn, () => (primary.value ? { low: 0.5, wide: 0.24 } : { low: 0.72, wide: 0.3 }));
const ok = new Spring(0, 420, 14);
let seq = 0;

const wakeOk = useFrame((dt) => {
  btn.value?.style.setProperty('--ok', Math.max(0, ok.step(dt)).toFixed(3));
  return !ok.settled;
});

function anticipate(e: PointerEvent): void {
  if (!primary.value || props.disabled || e.button !== 0 || !btn.value) return;
  const c = at(btn.value);
  ticks(c.x, c.y - c.h / 2 - 6, { dir: -Math.PI / 2, n: 3, r: 4, len: 14, fan: 0.5 });
  wobble(c.x - c.w / 2 - 6, c.y, { dir: -1, r: 10, life: 0.3 });
  wobble(c.x + c.w / 2 + 6, c.y, { dir: 1, r: 10, life: 0.3 });
  speedLines(c.x, c.y + c.h / 2 + 10, { n: 3, dir: 0, len: 16, spread: 0.1, life: 0.25 });
}

/** The impact a click throws. You can call it yourself. */
function impact(): void {
  const b = btn.value;
  if (!b) return;
  const c = at(b);
  const n = ++seq;
  ok.set(0);
  wakeOk();
  if (!primary.value) {
    sq.s.x = Math.min(sq.s.x, 0.8);
    sq.s.v += 4;
    sq.wake();
    const q = at(b, 1, 0);
    ticks(q.x - 8, q.y - 4, { dir: -1.05, n: 3, r: 5, len: 17, fan: 0.36, life: 0.5 });
    return;
  }
  sq.s.x = Math.min(sq.s.x, 0.6);
  sq.pop.x = 1.24;
  sq.tilt.x = -5;
  sq.wake();
  inverted.value = true;
  later(190, () => {
    inverted.value = false;
  });
  burst(c.x, c.y, { r: 98, spikes: 17, life: 0.48, ...(layer.value && { layer: layer.value }) });
  shards(c.x, c.y, { n: 11, speed: 260, size: 9, life: 0.95, arc: Math.PI * 2, grav: 300 });
  for (const [dx, dy] of [
    [-1, -0.5],
    [1, -1],
    [-1, 0.9],
    [1, 1],
  ] as const)
    puff(c.x + dx * (c.w / 2 + 6), c.y + dy * 26, { size: rnd(12, 16), vx: dx * 46, vy: dy * 30 - 6, life: rnd(0.75, 1.05) });
  sfx('don', c.x + 10, c.y - 70, { size: 64, rot: -0.12, life: 1.05 });
  later(200, () => {
    if (n !== seq) return;
    sq.s.x = 1.22;
    sq.wake();
    wobble(c.x - c.w / 2 - 8, c.y, { dir: -1 });
    wobble(c.x + c.w / 2 + 8, c.y, { dir: 1 });
    puff(c.x + 6, c.y - 44, { size: 14, vx: 22, vy: -52, life: 1.1 });
  });
}

/** Land a check on the button with a glint. It goes after `hold` seconds (0 keeps it). */
function done(hold = 1.8): void {
  const b = btn.value;
  if (!primary.value || !b) return;
  const n = seq;
  ok.to = 1;
  wakeOk();
  const q = at(b, 1, 0);
  sparkle(q.x - 16, q.y + 2, { r: 15, life: 1 });
  ticks(q.x - 2, q.y - 12, { dir: -0.8, n: 2, r: 6, len: 12 });
  if (hold > 0)
    later(hold * 1000, () => {
      if (n !== seq) return;
      ok.to = 0;
      wakeOk();
    });
}

defineExpose({ impact, done } satisfies ButtonExpose);
</script>

<template>
  <span class="m-control m-button-wrap">
    <canvas v-if="primary" ref="back" class="m-back" aria-hidden="true" />
    <button
      ref="btn"
      v-bind="$attrs"
      class="m-button"
      :class="{ alt: !primary, inv: inverted }"
      :type="type"
      :disabled="disabled"
      @pointerdown="anticipate"
      @click="impact"
    >
      <slot />
      <svg v-if="primary" class="ok" viewBox="0 0 24 18" aria-hidden="true"><path d="M3 9.5l6 6L21 2.5" /></svg>
    </button>
  </span>
</template>

<style scoped>
.m-button-wrap {
  display: inline-block;
  position: relative;
  isolation: isolate;
  vertical-align: middle;
}
.m-button {
  position: relative;
  padding: 14px 30px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: var(--m-r);
  background: var(--m-card);
  color: var(--m-ink);
  font: var(--m-font-display);
  letter-spacing: -0.01em;
  box-shadow: var(--m-sh);
  cursor: pointer;
  user-select: none;
  touch-action: manipulation;
  will-change: transform;
}
.m-button.inv {
  background: var(--m-ink);
  color: var(--m-card);
  box-shadow: none;
}
.m-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.ok {
  display: inline-block;
  width: calc(var(--ok, 0) * 24px);
  height: 18px;
  margin-left: calc(var(--ok, 0) * 6px);
  vertical-align: -2px;
  overflow: visible;
  fill: none;
  stroke: var(--m-acc);
  stroke-width: 4.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  transform: scale(var(--ok, 0));
}
</style>
