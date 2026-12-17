<script setup lang="ts">
/**
 * A loading bar. A storm cloud rides the leading edge, pebbles lift off the ground and ゴゴゴ rumbles; at the end a burst,
 * ドン! and a check. Emits `done` once each time it reaches 1.
 */
import { computed, ref, watch } from 'vue';
import { useBackLayer, useFrame } from '../core/composables';
import { at, burst, puff, shards, sparkle } from '../core/fx';
import { clamp, rnd } from '../core/math';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';

defineOptions({ name: 'MProgress' });

const props = withDefaults(
  defineProps<{
    /** Progress from 0 to 1. */
    value?: number;
    /** Visible and accessible label. */
    label?: string;
  }>(),
  { value: 0, label: '' },
);
const emit = defineEmits<{
  /** Fired once when the bar reaches 1. */
  done: [];
}>();

const bar = ref<HTMLElement | null>(null);
const back = ref<HTMLCanvasElement | null>(null);
const layer = useBackLayer(back);
const target = computed<number>((last) => Number.isFinite(props.value) ? clamp(props.value) : last ?? 0);
const fill = new Spring(target.value, 120, 18);
const check = new Spring(target.value >= 1 ? 1 : 0, 420, 14);
const p = ref(fill.x);
const ok = ref(check.x);
let finished = target.value >= 1;
let age = 0;
let nextCloud = 0;
let nextRumble = 0;

function edge(): { x: number; y: number; h: number } | null {
  if (!bar.value) return null;
  const c = at(bar.value, 0, 0.5);
  return { x: c.x + c.w * fill.x, y: c.y, h: c.h };
}

const wakeUp = useFrame((dt) => {
  age += dt;
  p.value = fill.step(dt);
  ok.value = Math.max(0, check.step(dt));
  const e = fill.v > 0.02 && fill.x < 0.995 && (age >= nextCloud || age >= nextRumble) && edge();
  if (e) {
    if (age >= nextCloud) {
      nextCloud = age + 0.16;
      puff(e.x - 4, e.y - e.h / 2 - 6, { size: rnd(8, 11), n: 5, vx: -18, vy: -10, life: 0.7 });
      shards(e.x - rnd(4, 24), e.y + e.h / 2, { n: 1, speed: 60, size: 3, dir: -Math.PI / 2, arc: 0.8, grav: 90, life: 0.7 });
    }
    if (age >= nextRumble) {
      nextRumble = age + 1.4;
      sfx('gogo', e.x, e.y - e.h / 2 - 34, { size: 22, style: 'dotted', rot: -0.08, life: 1.1 });
    }
  }
  return !(fill.settled && check.settled);
});

watch(target, (v) => {
  fill.to = v;
  wakeUp();
  if (v < 1) {
    finished = false;
    check.to = 0;
    return;
  }
  if (finished) return;
  finished = true;
  check.to = 1;
  emit('done');
  if (!bar.value) return;
  const c = at(bar.value, 1, 0.5);
  burst(c.x, c.y, { r: 50, spikes: 13, life: 0.45, ...(layer.value && { layer: layer.value }) });
  sfx('don', c.x - 20, c.y - 46, { size: 44 });
  sparkle(c.x + 18, c.y - 14, { r: 12, life: 0.9 });
});
</script>

<template>
  <div class="m-control m-progress">
    <canvas ref="back" class="m-back" aria-hidden="true" />
    <span v-if="props.label" class="text">{{ props.label }}</span>
    <div
      ref="bar"
      class="bar"
      role="progressbar"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="Math.round(target * 100)"
      :aria-label="props.label || undefined"
      :style="{ '--p': p, '--ok': ok }"
    >
      <span class="fill" />
      <svg class="ok" viewBox="0 0 24 18" aria-hidden="true"><path d="M3 9.5l6 6L21 2.5" /></svg>
    </div>
  </div>
</template>

<style scoped>
.m-progress {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(360px, 100%);
}
.text {
  font-weight: 700;
}
.bar {
  position: relative;
  height: 22px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: 999px;
  background: var(--m-card);
  box-shadow: 4px 5px 0 var(--m-soft);
}
.fill {
  position: absolute;
  inset: 2px auto 2px 2px;
  width: calc(var(--p) * (100% - 4px));
  border-radius: 999px;
  background: repeating-linear-gradient(-45deg, var(--m-pri) 0 8px, color-mix(in srgb, var(--m-pri) 70%, white) 8px 16px);
}
.ok {
  position: absolute;
  right: -34px;
  top: -4px;
  width: 26px;
  height: 22px;
  overflow: visible;
  fill: none;
  stroke: var(--m-acc);
  stroke-width: 4.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  transform: scale(var(--ok));
}
</style>
