<script setup lang="ts">
/**
 * A range slider. The thumb stretches into a teardrop and lags on a spring; drag fast and cumulus rolls up behind it,
 * let go and a crescent flies on ahead. A native range input on top keeps pointer, keyboard and forms native.
 */
import { computed, ref, watch } from 'vue';
import { useFrame } from '../core/composables';
import { at, puff, slash, ticks } from '../core/fx';
import { clamp } from '../core/math';
import { Spring } from '../core/spring';

defineOptions({ name: 'MSlider' });

const props = withDefaults(
  defineProps<{
    /** Lowest value. */
    min?: number;
    /** Highest value. */
    max?: number;
    /** Distance between allowed values. */
    step?: number;
    /** Visible label. */
    label?: string;
    /** Shown after the value, e.g. `%`. */
    unit?: string;
    /** Disables the slider. */
    disabled?: boolean;
    /** Form field name. */
    name?: string;
  }>(),
  { min: 0, max: 100, step: 1, label: '', unit: '', disabled: false },
);
/** Current value. */
const model = defineModel<number>({ default: 0 });

const thumb = ref<HTMLElement | null>(null);
const frac = computed<number>((last) => {
  const f = (model.value - props.min) / (props.max - props.min || 1);
  return Number.isFinite(f) ? clamp(f) : last ?? 0;
});
const pos = new Spring(frac.value, 260, 19);
const p = ref(pos.x);
const vel = ref(0);
let lastPuff = 0;
let age = 0;

const wakeUp = useFrame((dt) => {
  age += dt;
  p.value = pos.step(dt);
  vel.value = pos.v;
  if (Math.abs(pos.v) > 2.2 && age - lastPuff > 0.07 && thumb.value) {
    // cumulus rolls up behind a fast drag
    lastPuff = age;
    const c = at(thumb.value);
    const dir = Math.sign(pos.v);
    puff(c.x - dir * 14, c.y + 4, { size: 7 + Math.min(6, Math.abs(pos.v)), n: 4, vx: -dir * 26, vy: -14, life: 0.6 });
  }
  return !pos.settled;
});

watch(frac, (f) => {
  pos.to = f;
  wakeUp();
});

function release(): void {
  if (!thumb.value) return;
  const c = at(thumb.value);
  const dir = pos.v < 0 ? -1 : 1;
  slash(c.x + dir * 24, c.y - 2, { len: 40, ang: dir > 0 ? -0.2 : Math.PI + 0.2, thick: 8, life: 0.36 });
  ticks(c.x, c.y, { n: 3, r: 16, len: 8, dir: -Math.PI / 2, fan: 0.5 });
}

const stretch = computed(() => Math.min(0.8, Math.abs(vel.value) * 0.12));
</script>

<template>
  <label class="m-control m-slider" :class="{ disabled: props.disabled }">
    <span v-if="props.label" class="head">
      <span>{{ props.label }}</span>
      <output>{{ model }}{{ props.unit }}</output>
    </span>
    <span class="rail" :style="{ '--p': p, '--s': stretch, '--dir': vel < 0 ? -1 : 1 }">
      <span class="fill" aria-hidden="true" />
      <span ref="thumb" class="thumb" aria-hidden="true" />
      <input
        v-model.number="model"
        type="range"
        :min="props.min"
        :max="props.max"
        :step="props.step"
        :name="props.name"
        :disabled="props.disabled"
        :aria-valuetext="`${String(model)}${props.unit}`"
        :aria-label="props.label || undefined"
        @change="release"
      />
    </span>
  </label>
</template>

<style scoped>
.m-slider {
  display: inline-flex;
  flex-direction: column;
  gap: 10px;
  width: min(320px, 100%);
}
.m-slider.disabled {
  opacity: 0.45;
}
.head {
  display: flex;
  justify-content: space-between;
  font-weight: 700;
}
output {
  font: var(--m-font-display);
  font-size: 16px;
}
.rail {
  position: relative;
  height: 30px;
}
.rail::before,
.fill {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 10px;
  height: 10px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: 999px;
  background: var(--m-track);
}
.fill {
  right: auto;
  width: calc(var(--p) * 100%);
  min-width: 10px;
  background: var(--m-pri);
}
.thumb {
  position: absolute;
  top: 2px;
  left: calc(var(--p) * (100% - 26px));
  width: 26px;
  height: 26px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: 50%;
  background: var(--m-card);
  box-shadow: 3px 3px 0 var(--m-soft);
  transform-origin: calc(50% + var(--dir) * 13px) 50%;
  transform: scale(calc(1 + var(--s)), calc(1 - var(--s) * 0.3));
  pointer-events: none;
}
input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  opacity: 0;
  cursor: grab;
}
input:disabled {
  cursor: not-allowed;
}
input:focus-visible ~ .thumb,
.rail:has(input:focus-visible) .thumb {
  outline: 2.5px solid var(--m-acc);
  outline-offset: 3px;
}
</style>
