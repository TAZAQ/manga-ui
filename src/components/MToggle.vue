<script setup lang="ts">
/**
 * A switch. The knob smears across, slams into the end and throws up a splash, and the track floods and settles.
 * Built on a native checkbox with `role="switch"`, so it works in forms and with the keyboard.
 */
import { ref, watch } from 'vue';
import { useFrame } from '../core/composables';
import { at, puff, speedLines, splash, wobble } from '../core/fx';
import { Spring } from '../core/spring';

defineOptions({ name: 'MToggle' });

const props = withDefaults(
  defineProps<{
    /** Visible label. */
    label?: string;
    /** Disables the toggle. */
    disabled?: boolean;
    /** Form field name. */
    name?: string;
  }>(),
  { label: '', disabled: false },
);
/** Whether the switch is on. */
const model = defineModel<boolean>({ default: false });

const knob = ref<HTMLElement | null>(null);
const pos = new Spring(model.value ? 1 : 0, 340, 17);
const p = ref(pos.x);
const stretch = ref(0);
let landed = true;

const wakeUp = useFrame((dt) => {
  p.value = pos.step(dt);
  stretch.value = Math.min(0.7, Math.abs(pos.v) * 0.09);
  if (!landed && Math.abs(pos.x - pos.to) < 0.06 && knob.value) {
    landed = true;
    const dir = pos.to > 0.5 ? 1 : -1;
    const c = at(knob.value);
    splash(c.x + dir * 10, c.y + c.h / 2 + 2, { w: 30, h: 22 });
    wobble(c.x + dir * 14, c.y, { dir, r: 12 });
    puff(c.x - dir * 22, c.y + 4, { size: 8, n: 4, vx: -dir * 30, life: 0.6 });
  }
  return !pos.settled;
});

watch(model, (on) => {
  pos.to = on ? 1 : 0;
  landed = false;
  if (knob.value) {
    const c = at(knob.value);
    speedLines(c.x, c.y, { n: 4, dir: on ? Math.PI : 0, len: 22, spread: 8, life: 0.28 });
  }
  wakeUp();
});
</script>

<template>
  <label class="m-control m-toggle" :class="{ disabled: props.disabled }">
    <input v-model="model" class="m-sr" type="checkbox" role="switch" :name="props.name" :disabled="props.disabled" />
    <span class="track" :style="{ '--p': p, '--s': stretch }" aria-hidden="true">
      <span class="flood" />
      <span ref="knob" class="knob" />
    </span>
    <span v-if="props.label" class="text">{{ props.label }}</span>
  </label>
</template>

<style scoped>
.m-toggle {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  user-select: none;
}
.m-toggle.disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.track {
  position: relative;
  width: 60px;
  height: 34px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: 999px;
  background: var(--m-track);
  box-shadow: 4px 5px 0 var(--m-soft);
  overflow: hidden;
  flex: none;
}
.flood {
  position: absolute;
  inset: 0;
  background: var(--m-pri);
  transform-origin: left center;
  transform: scaleX(var(--p));
}
.knob {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 22px;
  height: 22px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: 50%;
  background: var(--m-card);
  transform: translateX(calc(var(--p) * 26px)) scale(calc(1 + var(--s)), calc(1 - var(--s) * 0.35));
}
input:focus-visible + .track {
  outline: 2.5px solid var(--m-acc);
  outline-offset: 3px;
}
</style>
