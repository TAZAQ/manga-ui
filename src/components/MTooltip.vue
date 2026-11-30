<script setup lang="ts">
/**
 * A help button whose hint springs out like a speech bubble, with puffs and a hollow カチッ.
 * Opens on hover, focus and tap; Escape closes it. The hint is linked with `aria-describedby`.
 */
import { ref, useId } from 'vue';
import { useFrame } from '../core/composables.ts';
import { at, puff } from '../core/fx.ts';
import { sfx } from '../core/sfx.ts';
import { Spring } from '../core/spring.ts';

defineOptions({ name: 'MTooltip' });

const props = withDefaults(
  defineProps<{
    /** The hint. */
    text: string;
    /** Accessible name of the button. */
    label?: string;
  }>(),
  { label: 'Help' },
);
defineSlots<{
  /** Button content; a question mark by default. */
  default?: () => unknown;
}>();

const uid = useId();
const bubble = ref<HTMLElement | null>(null);
const open = ref(false);
const s = new Spring(0, 520, 15);
const scale = ref(0);

const wakeUp = useFrame((dt) => {
  scale.value = Math.max(0, s.step(dt));
  return !s.settled;
});

function set(on: boolean): void {
  if (open.value === on) return;
  open.value = on;
  s.to = on ? 1 : 0;
  wakeUp();
  if (!on || !bubble.value) return;
  const c = at(bubble.value, 0.5, 1);
  puff(c.x - c.w / 2, c.y - 6, { size: 7, n: 3, vx: -24, vy: -10, life: 0.55 });
  puff(c.x + c.w / 2, c.y - 6, { size: 7, n: 3, vx: 24, vy: -10, life: 0.55 });
  sfx('kachi', c.x + c.w / 2 + 6, c.y - c.h - 8, { size: 22, style: 'hollow', rot: 0.12, life: 0.75 });
}
</script>

<template>
  <span class="m-control m-tooltip" @pointerenter="set(true)" @pointerleave="set(false)" @keydown.esc="set(false)">
    <button
      type="button"
      class="q"
      :aria-label="props.label"
      :aria-describedby="uid"
      @focus="set(true)"
      @blur="set(false)"
      @click="set(!open)"
    >
      <slot>?</slot>
    </button>
    <span :id="uid" ref="bubble" role="tooltip" class="bubble" :class="{ open }" :style="{ '--s': scale }">{{ props.text }}</span>
  </span>
</template>

<style scoped>
.m-tooltip {
  position: relative;
  display: inline-block;
  vertical-align: middle;
}
.q {
  width: 30px;
  height: 30px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: 50%;
  background: var(--m-card);
  box-shadow: 3px 3px 0 var(--m-soft);
  font: var(--m-font-display);
  font-size: 16px;
  color: var(--m-ink);
  cursor: pointer;
}
.bubble {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 14px);
  width: max-content;
  max-width: 240px;
  padding: 8px 14px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: var(--m-r);
  background: var(--m-card);
  box-shadow: 4px 4px 0 var(--m-soft);
  font-weight: 600;
  transform-origin: 50% calc(100% + 12px);
  transform: translateX(-50%) scale(var(--s));
  visibility: hidden;
  pointer-events: none;
  z-index: 10;
}
.bubble.open,
.bubble[style*='--s: 0.'] {
  visibility: visible;
}
.bubble::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 100%;
  width: 14px;
  height: 14px;
  border: solid var(--m-ink);
  border-width: 0 var(--m-bw) var(--m-bw) 0;
  background: var(--m-card);
  transform: translate(-50%, -50%) rotate(45deg);
}
</style>
