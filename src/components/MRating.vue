<script setup lang="ts">
/**
 * Stars that pop in one after another, with wedges and a hollow ポン on the last; full marks get a burst.
 * Native radios underneath: arrow keys and forms work.
 */
import { ref, useId, useTemplateRef, watch } from 'vue';
import { later } from '../core/clock';
import { useBackLayer, useFrame } from '../core/composables';
import { at, burst, ticks } from '../core/fx';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';

defineOptions({ name: 'MRating' });

const props = withDefaults(
  defineProps<{
    /** Number of stars. */
    max?: number;
    /** Group legend. */
    label?: string;
    /** Disables the rating. */
    disabled?: boolean;
    /** Form field name; generated when omitted. */
    name?: string;
  }>(),
  { max: 5, label: '', disabled: false },
);
/** Stars given, 0 to `max`. */
const model = defineModel<number>({ default: 0 });

const uid = useId();
const stars = useTemplateRef<HTMLElement[]>('stars');
const back = ref<HTMLCanvasElement | null>(null);
const layer = useBackLayer(back);
const springs: Spring[] = [];
/** Star `i`'s spring, made the first time it is needed, so stars added by a larger `max` work too. */
const spring = (i: number): Spring => (springs[i] ??= new Spring(i < model.value ? 1 : 0, 520, 13));
const stepAll = (dt: number): number[] => Array.from({ length: props.max }, (_, i) => Math.max(0, spring(i).step(dt)));
const scale = ref(stepAll(0));

const wakeUp = useFrame((dt) => {
  scale.value = stepAll(dt);
  return springs.some((s) => !s.settled);
});

watch([model, () => props.max], ([value, max], [previous], onCleanup) => {
  springs.splice(max);
  const n = Math.min(value, max);
  let canceled = false;
  onCleanup(() => {
    canceled = true;
  });
  springs.forEach((s, i) => {
    if (i >= n || value === previous) s.to = i < n ? 1 : 0;
  });
  wakeUp();
  if (value === previous) return;
  for (let i = 0; i < n; i++)
    later(i * 70, () => {
      if (canceled) return;
      const s = spring(i);
      s.to = 1;
      s.v += 6;
      wakeUp();
      const el = stars.value?.[i];
      if (i !== n - 1 || !el) return;
      const c = at(el);
      ticks(c.x, c.y, { n: 3, r: 16, len: 10, dir: -Math.PI / 2, fan: 0.55 });
      sfx('pon', c.x + 26, c.y - 26, { size: 24, style: 'hollow', rot: 0.14, life: 0.8 });
      if (n === props.max) burst(c.x - c.w * 2, c.y, { r: 70, spikes: 15, life: 0.45, ...(layer.value && { layer: layer.value }) });
    });
});
</script>

<template>
  <fieldset class="m-control m-rating" :disabled="props.disabled">
    <canvas ref="back" class="m-back" aria-hidden="true" />
    <legend v-if="props.label">{{ props.label }}</legend>
    <label v-for="i in props.max" :key="i" class="star-wrap">
      <input v-model="model" class="m-sr" type="radio" :name="props.name ?? uid" :value="i" :aria-label="`${String(i)} of ${String(props.max)}`" />
      <svg ref="stars" class="star" viewBox="0 0 24 24" aria-hidden="true">
        <path class="empty" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" />
        <path
          class="full"
          :style="{ transform: `scale(${String(scale[i - 1] ?? 0)})` }"
          d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"
        />
      </svg>
    </label>
  </fieldset>
</template>

<style scoped>
.m-rating {
  position: relative;
  isolation: isolate;
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  margin-bottom: 6px;
  padding: 0;
  font-weight: 700;
}
.star-wrap {
  cursor: pointer;
}
.m-rating:disabled .star-wrap {
  opacity: 0.45;
  cursor: not-allowed;
}
.star {
  display: block;
  width: 36px;
  height: 36px;
  overflow: visible;
  stroke: var(--m-ink);
  stroke-width: 1.8;
  stroke-linejoin: round;
}
.empty {
  fill: var(--m-card);
}
.full {
  fill: var(--m-acc);
  transform-origin: 12px 12px;
}
input:focus-visible + .star {
  outline: 2.5px solid var(--m-acc);
  outline-offset: 2px;
  border-radius: 6px;
}
</style>
