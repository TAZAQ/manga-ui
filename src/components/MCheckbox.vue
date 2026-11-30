<script setup lang="ts">
/**
 * A checkbox that slashes: two crescents swing round the box, crystals fly, the tick draws itself and ズザッ lands
 * in dotted letters. A native checkbox underneath keeps forms and keyboard working.
 */
import { ref, watch } from 'vue';
import { useFrame } from '../core/composables';
import { at, shards, slash } from '../core/fx';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';

defineOptions({ name: 'MCheckbox' });

const props = withDefaults(
  defineProps<{
    /** Disables the checkbox. */
    disabled?: boolean;
    /** Form field name. */
    name?: string;
    /** Value submitted with the form when checked. */
    value?: string;
  }>(),
  { disabled: false, value: 'on' },
);
/** Whether the box is ticked. */
const model = defineModel<boolean>({ default: false });
defineSlots<{
  /** Label text. */
  default?: () => unknown;
}>();

const box = ref<HTMLElement | null>(null);
const draw = new Spring(model.value ? 1 : 0, 260, 20);
const pop = new Spring(1, 420, 11);
const d = ref(draw.x);
const s = ref(1);

const wakeUp = useFrame((dt) => {
  d.value = Math.max(0, draw.step(dt));
  s.value = pop.step(dt);
  return !(draw.settled && pop.settled);
});

watch(model, (on) => {
  draw.to = on ? 1 : 0;
  pop.v = on ? -7 : -3;
  wakeUp();
  if (!on || !box.value) return;
  const c = at(box.value);
  slash(c.x - 6, c.y + 4, { len: 46, ang: -0.6, thick: 9, life: 0.4 });
  slash(c.x + 6, c.y - 4, { len: 46, ang: 2.5, thick: 9, life: 0.44 });
  shards(c.x, c.y, { n: 6, speed: 170, size: 4, arc: Math.PI * 1.6 });
  sfx('zuza', c.x + 54, c.y - 26, { size: 30, style: 'dotted', rot: -0.1 });
});
</script>

<template>
  <label class="m-control m-checkbox" :class="{ disabled: props.disabled }">
    <input v-model="model" class="m-sr" type="checkbox" :name="props.name" :value="props.value" :disabled="props.disabled" />
    <span ref="box" class="box" :style="{ '--d': d, '--s': s }" aria-hidden="true">
      <svg viewBox="0 0 24 24"><path pathLength="1" d="M5 12.5l4.5 4.5L19 6.5" /></svg>
    </span>
    <span class="text"><slot /></span>
  </label>
</template>

<style scoped>
.m-checkbox {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  user-select: none;
}
.m-checkbox.disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.box {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: 8px;
  background: var(--m-card);
  box-shadow: 3px 4px 0 var(--m-soft);
  transform: scale(var(--s));
  flex: none;
}
svg {
  width: 22px;
  height: 22px;
  overflow: visible;
  fill: none;
  stroke: var(--m-acc);
  stroke-width: 4;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: calc(1 - var(--d));
}
input:focus-visible + .box {
  outline: 2.5px solid var(--m-acc);
  outline-offset: 3px;
}
</style>
