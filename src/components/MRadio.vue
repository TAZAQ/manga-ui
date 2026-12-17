<script setup lang="ts">
/**
 * A radio group. The picked dot springs in with a fan of wedges, two puffs and a hollow ポン.
 * Native radios in a fieldset underneath: arrow keys, forms and screen readers work as usual.
 */
import { ref, useId, watch } from 'vue';
import { useFrame } from '../core/composables';
import { at, puff, ticks } from '../core/fx';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';

export interface RadioOption {
  value: string;
  label: string;
  /** Disables this option only. */
  disabled?: boolean;
}

defineOptions({ name: 'MRadio' });

const props = withDefaults(
  defineProps<{
    /** The choices. */
    options: RadioOption[];
    /** Group legend. */
    label?: string;
    /** Disables the whole group. */
    disabled?: boolean;
    /** Form field name; generated when omitted. */
    name?: string;
  }>(),
  { label: '', disabled: false },
);
/** Value of the picked option. */
const model = defineModel<string>({ default: '' });

const uid = useId();
const group = ref<HTMLFieldSetElement | null>(null);
const springs = new Map<string, Spring>();
const scale = ref<Record<string, number>>({});
const spring = (v: string): Spring => {
  let s = springs.get(v);
  if (!s) springs.set(v, (s = new Spring(v === model.value ? 1 : 0, 520, 14)));
  return s;
};
for (const o of props.options) scale.value[o.value] = spring(o.value).x;

const wakeUp = useFrame((dt) => {
  let busy = false;
  for (const [v, s] of springs) {
    scale.value[v] = Math.max(0, s.step(dt));
    busy ||= !s.settled;
  }
  return busy;
});

watch(model, (v) => {
  for (const [k, s] of springs) s.to = k === v ? 1 : 0;
  spring(v).to = 1;
  wakeUp();
  const i = props.options.findIndex((o) => o.value === v);
  // from the DOM: a v-for ref array does not keep source order once the options change
  const el = group.value?.querySelectorAll<HTMLElement>('.ring')[i];
  if (!el) return;
  const c = at(el);
  ticks(c.x, c.y, { n: 5, r: 15, len: 10, dir: -Math.PI / 2, fan: 0.5 });
  puff(c.x - 16, c.y + 8, { size: 6, n: 3, vx: -20, vy: -6, life: 0.55 });
  puff(c.x + 16, c.y + 8, { size: 6, n: 3, vx: 20, vy: -6, life: 0.55 });
  sfx('pon', c.x + 30, c.y - 24, { size: 26, style: 'hollow', rot: 0.12, life: 0.8 });
});
</script>

<template>
  <fieldset ref="group" class="m-control m-radio" :disabled="props.disabled">
    <legend v-if="props.label">{{ props.label }}</legend>
    <label v-for="o in props.options" :key="o.value" class="opt" :class="{ disabled: props.disabled || o.disabled }">
      <input v-model="model" class="m-sr" type="radio" :name="props.name ?? uid" :value="o.value" :disabled="o.disabled" />
      <span class="ring" aria-hidden="true"><span class="dot" :style="{ '--s': scale[o.value] ?? 0 }" /></span>
      <span>{{ o.label }}</span>
    </label>
  </fieldset>
</template>

<style scoped>
.m-radio {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 22px;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  margin-bottom: 8px;
  padding: 0;
  font-weight: 700;
}
.opt {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  user-select: none;
}
.opt.disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.ring {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: 50%;
  background: var(--m-card);
  box-shadow: 3px 3px 0 var(--m-soft);
}
.dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--m-acc);
  transform: scale(var(--s));
}
input:focus-visible + .ring {
  outline: 2.5px solid var(--m-acc);
  outline-offset: 3px;
}
</style>
