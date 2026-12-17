<script setup lang="ts">
/**
 * Tabs. The raised tab slides to the one you pick, stretching, and lands with wedges and a puff.
 * Follows the WAI-ARIA tabs pattern: arrow keys, Home and End move and select. The default slot is the panel.
 */
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { useFrame } from '../core/composables';
import { at, puff, ticks } from '../core/fx';
import { Spring } from '../core/spring';

defineOptions({ name: 'MTabs' });

const props = withDefaults(
  defineProps<{
    /** Tab labels. */
    tabs: string[];
    /** Accessible name of the tab list. */
    label?: string;
  }>(),
  { label: '' },
);
/** Index of the selected tab. */
const model = defineModel<number>({ default: 0 });
defineSlots<{
  /** The panel for the selected tab. */
  default?: (p: { index: number; tab: string }) => unknown;
}>();

const uid = useId();
const list = ref<HTMLElement | null>(null);
/** The tab at `i`, read from the DOM: a v-for ref array does not keep source order once the tabs change. */
const tab = (i: number): HTMLElement | undefined => list.value?.querySelectorAll<HTMLElement>('[role=tab]')[i];
const x = new Spring(0, 300, 22);
const w = new Spring(0, 300, 22);
const style = ref({ left: '0px', width: '0px', '--s': '0' });
let landed = true;

const wakeUp = useFrame((dt) => {
  style.value = { left: `${String(x.step(dt))}px`, width: `${String(w.step(dt))}px`, '--s': String(Math.min(0.5, Math.abs(x.v) / 2500)) };
  const el = tab(model.value);
  if (!landed && Math.abs(x.x - x.to) < 2 && el) {
    landed = true;
    const c = at(el);
    ticks(c.x, c.y - c.h / 2, { n: 3, r: 4, len: 12, dir: -Math.PI / 2, fan: 0.5 });
    puff(c.x - Math.sign(x.v || 1) * (c.w / 2), c.y + c.h / 2 - 4, { size: 7, n: 3, vy: -10, life: 0.55 });
  }
  return !(x.settled && w.settled);
});

function target(snap: boolean): void {
  const el = tab(model.value);
  if (!el) return;
  x.to = el.offsetLeft;
  w.to = el.offsetWidth;
  if (snap) {
    x.set(x.to);
    w.set(w.to);
  }
  wakeUp();
}

watch(model, () => {
  landed = false;
  target(false);
});
let ro: ResizeObserver | undefined;
onMounted(() => {
  target(true);
  if (typeof ResizeObserver !== 'undefined' && list.value) {
    ro = new ResizeObserver(() => {
      target(true);
    });
    ro.observe(list.value);
  }
});
onBeforeUnmount(() => ro?.disconnect());

function key(e: KeyboardEvent): void {
  const n = props.tabs.length;
  const next = { ArrowRight: model.value + 1, ArrowLeft: model.value - 1 + n, Home: 0, End: n - 1 }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  // the model still reads the old value until the parent re-renders, so keep the index
  const i = next % n;
  model.value = i;
  tab(i)?.focus();
}
</script>

<template>
  <div class="m-control m-tabs">
    <div ref="list" class="list" role="tablist" :aria-label="props.label || undefined" @keydown="key">
      <span class="raised" :style="style" aria-hidden="true" />
      <button
        v-for="(t, i) in props.tabs"
        :id="`${uid}-t${String(i)}`"
        :key="t"
        class="tab"
        type="button"
        role="tab"
        :aria-selected="i === model"
        :aria-controls="`${uid}-p`"
        :tabindex="i === model ? 0 : -1"
        @click="model = i"
      >
        {{ t }}
      </button>
    </div>
    <div :id="`${uid}-p`" class="panel" role="tabpanel" :aria-labelledby="`${uid}-t${String(model)}`">
      <slot :index="model" :tab="props.tabs[model] ?? ''" />
    </div>
  </div>
</template>

<style scoped>
.list {
  position: relative;
  display: inline-flex;
  gap: 4px;
  padding: 5px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: calc(var(--m-r) + 5px);
  background: var(--m-track);
  isolation: isolate;
}
.raised {
  position: absolute;
  top: 5px;
  bottom: 5px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: var(--m-r);
  background: var(--m-card);
  box-shadow: 4px 4px 0 var(--m-soft);
  transform: scaleX(calc(1 + var(--s))) scaleY(calc(1 - var(--s) * 0.4));
  z-index: -1;
}
.tab {
  padding: 9px 18px;
  border: 0;
  border-radius: var(--m-r);
  background: none;
  font: var(--m-font-display);
  font-size: 16px;
  color: var(--m-dim);
  cursor: pointer;
}
.tab[aria-selected='true'] {
  color: var(--m-ink);
}
.panel {
  padding-top: 14px;
}
.panel:empty {
  display: none;
}
</style>
