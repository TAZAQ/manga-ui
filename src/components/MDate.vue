<script setup lang="ts">
/**
 * A date field that stamps the date down like a hanko: the field ducks and bounces back, a burst flashes behind it
 * (never over the date) and ドン! lands. It is a native `<input type="date">`: the value is always `YYYY-MM-DD` (or `''`), and the browser
 * shows it and its calendar in the reader's own locale. Extra attributes go to the native input.
 */
import { ref } from 'vue';
import { useBackLayer, useFrame } from '../core/composables';
import { at, burst, puff, ticks } from '../core/fx';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';

defineOptions({ name: 'MDate', inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Visible label. */
    label?: string;
    /** Earliest date allowed, `YYYY-MM-DD`. */
    min?: `${number}-${number}-${number}`;
    /** Latest date allowed, `YYYY-MM-DD`. */
    max?: `${number}-${number}-${number}`;
    /** Disables the field. */
    disabled?: boolean;
    /** Form field name. */
    name?: string;
  }>(),
  { label: '', disabled: false },
);
/** The date as `YYYY-MM-DD`; `''` while empty or incomplete. */
const model = defineModel<string>({ default: '' });

const input = ref<HTMLInputElement | null>(null);
const back = ref<HTMLCanvasElement | null>(null);
const layer = useBackLayer(back);
const pop = new Spring(1, 420, 11);
const s = ref(1);
const wakeUp = useFrame((dt) => {
  s.value = pop.step(dt);
  return !pop.settled;
});

/** Runs on `change`: a picked or fully typed date gets the stamp, a cleared one a puff of dust. */
function stamp(): void {
  const el = input.value;
  if (!el) return;
  const c = at(el);
  if (!el.value) {
    puff(c.x, c.y, { size: 7, n: 4, life: 0.5 });
    return;
  }
  pop.v = -6;
  wakeUp();
  burst(c.x, c.y, { r: 70, spikes: 15, life: 0.34, ...(layer.value && { layer: layer.value }) });
  ticks(c.x + c.w / 2 - 6, c.y - c.h / 2, { n: 3, r: 10, len: 8 });
  sfx('don', c.x + c.w / 2 + 6, c.y - c.h / 2 - 8, { size: 28, rot: -0.12 });
}
</script>

<template>
  <label class="m-control m-date">
    <canvas ref="back" class="m-back" aria-hidden="true" />
    <span v-if="props.label" class="text">{{ props.label }}</span>
    <input
      ref="input"
      v-model="model"
      v-bind="$attrs"
      type="date"
      :style="{ '--s': s }"
      :name="props.name"
      :min="props.min"
      :max="props.max"
      :disabled="props.disabled"
      @change="stamp"
    />
  </label>
</template>

<style scoped>
.m-date {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  flex-direction: column;
  gap: 8px;
  width: min(320px, 100%);
}
.text {
  font-weight: 700;
}
input {
  /* the calendar popup and the picker icon follow the kit's theme, not only the page's */
  color-scheme: var(--m-scheme);
  min-height: 48px;
  padding: 10px 16px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: var(--m-r);
  background: var(--m-card);
  box-shadow: var(--m-sh);
  font: inherit;
  color: inherit;
  outline: none;
  transform: scale(var(--s));
}
input:focus-visible {
  border-color: var(--m-acc);
  box-shadow: 6px 7px 0 var(--m-acc);
}
input:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
