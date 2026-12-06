<script setup lang="ts">
/**
 * A divider drawn with a rough ink brush, torn at the edges, its bristles breaking up toward the tail. With a label
 * the stroke swells toward the text; without one it keeps one width. When it scrolls into view the label lands like
 * a stamp and the brush sweeps out from it. A `role="separator"` named by its label; every divider gets its own stroke.
 */
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { useFrame } from '../core/composables';
import { calm } from '../core/fx';
import { clamp, easeOut } from '../core/math';
import { Spring } from '../core/spring';
import { LEAD, LEN, seedOf, stroke } from './divider';

defineOptions({ name: 'MDivider' });

const props = withDefaults(
  defineProps<{
    /** Where the label sits: `start` and `end` keep a short stroke between it and the edge. */
    align?: 'start' | 'center' | 'end';
  }>(),
  { align: 'center' },
);
const slots = defineSlots<{
  /** Label. Leave empty for a plain line. */
  default?: () => unknown;
}>();

const id = useId();
const seed = seedOf(id);
const labeled = computed(() => Boolean(slots.default));

interface Part {
  h: number;
  d: string;
  /** Flipped, so the stroke's head touches a label on its right. */
  mirror: boolean;
  /** The short stroke between a start/end label and the edge. */
  lead: boolean;
}
const part = (n: number, mirror: boolean, lead = false, flat = false): Part => ({ mirror, lead, ...stroke(seed + n * 7919, lead ? LEAD : LEN, flat) });
const strokes = computed<{ before?: Part; after: Part }>(() => {
  if (!labeled.value) return { after: part(0, false, false, true) };
  return { before: part(1, true, props.align === 'start'), after: part(2, false, props.align === 'end') };
});

const root = ref<HTMLElement | null>(null);
/** The label's stamp: from big to its size, with a bounce. */
const stamp = new Spring(1, 520, 15);
// at rest it is fully drawn: that is what server rendering, reduced motion and a browser without JS show
const draw = ref(1);
const scale = ref(1);
const inked = ref(true);
let age = 0;

const wakeUp = useFrame((dt) => {
  age += dt;
  scale.value = stamp.step(dt);
  // the brush starts once the stamp has hit the paper
  const t = clamp((age - (labeled.value ? 0.14 : 0)) / 0.45);
  draw.value = easeOut(t);
  return !(stamp.settled && t >= 1);
});

function play(): void {
  age = 0;
  draw.value = 0;
  inked.value = true;
  stamp.set(1.35);
  stamp.to = 1;
  scale.value = stamp.x;
  wakeUp();
}

let seen: IntersectionObserver | undefined;
onMounted(() => {
  if (calm() || !root.value) return;
  draw.value = 0;
  inked.value = false;
  if (typeof IntersectionObserver === 'undefined') {
    play();
    return;
  }
  seen = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    seen?.disconnect();
    play();
  });
  seen.observe(root.value);
});
onBeforeUnmount(() => seen?.disconnect());
</script>

<template>
  <div
    ref="root"
    class="m-control m-divider"
    role="separator"
    aria-orientation="horizontal"
    :aria-labelledby="labeled ? `${id}-label` : undefined"
    :style="{ '--draw': draw, '--stamp': scale }"
  >
    <svg
      v-if="strokes.before"
      class="stroke"
      :class="{ mirror: strokes.before.mirror, lead: strokes.before.lead }"
      :viewBox="`0 0 ${strokes.before.lead ? LEAD : LEN} ${strokes.before.h}`"
      :height="strokes.before.h"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path :d="strokes.before.d" />
    </svg>
    <span v-if="labeled" :id="`${id}-label`" class="label" :class="{ inked }"><slot /></span>
    <svg
      class="stroke"
      :class="{ lead: strokes.after.lead }"
      :viewBox="`0 0 ${strokes.after.lead ? LEAD : LEN} ${strokes.after.h}`"
      :height="strokes.after.h"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path :d="strokes.after.d" />
    </svg>
  </div>
</template>

<style scoped>
.m-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 30px;
  margin-block: 12px;
  /* the brush: ink on light paper; at night ink would glare and a gray mix looks muddy, so it takes the lavender */
  --m-divider-ink: var(--m-ink);
}
:where(.dark, [data-theme='dark']) .m-divider {
  --m-divider-ink: color-mix(in oklab, var(--m-pri) 82%, transparent);
}
.stroke {
  flex: 1 1 0;
  min-width: 24px;
  overflow: visible;
  fill: var(--m-divider-ink);
  /* clip-path is in the svg's own space, so a mirrored stroke also sweeps out from the label */
  clip-path: inset(-50% calc((1 - var(--draw)) * 100%) -50% 0);
}
.mirror {
  transform: scaleX(-1);
}
.lead {
  flex: 0 0 44px;
}
.label {
  flex: 0 1 auto;
  min-width: 0;
  padding: 0 2px;
  font: var(--m-font-display);
  font-size: 18px;
  text-transform: uppercase;
  text-align: center;
  opacity: 0;
  transform: scale(var(--stamp));
}
.label.inked {
  opacity: 1;
}
</style>
