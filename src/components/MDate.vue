<script setup lang="ts">
/**
 * A date field that stamps the date down like a hanko: the field ducks and bounces back, a burst flashes behind it
 * (never over the date) and ドン! lands. It is a native `<input type="date">`, so the value is always `YYYY-MM-DD`
 * (or `''`), typing works in the reader's own date format and forms see a real date field. With a mouse the
 * calendar button (or Alt+↓) opens the kit's `MCalendar`; on touch screens the system's own picker opens instead.
 * Extra attributes go to the native input.
 */
import { computed, nextTick, onMounted, ref, useAttrs, useId } from 'vue';
import { useBackLayer, useFrame } from '../core/composables';
import { at, burst, puff, speedLines, ticks } from '../core/fx';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';
import type { CalendarExpose } from './expose';
import MCalendar from './MCalendar.vue';
import { usePopover } from './popover';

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
    /** Language of the kit's calendar (BCP 47: `ru`, `en-GB`). Default: `<html lang>`, else the browser's. Typing in the field always follows the browser's own language. */
    locale?: string;
    /** Accessible name of the calendar button and the calendar it opens. */
    pickerLabel?: string;
    /** Accessible name of the calendar's previous-month button. */
    prevLabel?: string;
    /** Accessible name of the calendar's next-month button. */
    nextLabel?: string;
  }>(),
  { label: '', disabled: false, pickerLabel: 'Choose date', prevLabel: 'Previous month', nextLabel: 'Next month' },
);
/** The date as `YYYY-MM-DD`; `''` while empty or incomplete. */
const model = defineModel<string>({ default: '' });

const attrs = useAttrs();
const uid = useId();
const id = computed(() => (typeof attrs['id'] === 'string' ? attrs['id'] : uid));
const MOUSE = '(hover: hover) and (pointer: fine)';
/** What the calendar gets from the field, leaving out what is not set. */
const calendar = computed(() => ({
  ...(props.min && { min: props.min }),
  ...(props.max && { max: props.max }),
  ...(props.locale && { locale: props.locale }),
  prevLabel: props.prevLabel,
  nextLabel: props.nextLabel,
}));

const input = ref<HTMLInputElement | null>(null);
const opener = ref<HTMLButtonElement | null>(null);
const sheet = ref<HTMLElement | null>(null);
const cal = ref<CalendarExpose | null>(null);
const back = ref<HTMLCanvasElement | null>(null);
const layer = useBackLayer(back);
const picker = usePopover(input, sheet, () => {
  // closed by Escape or a click outside: focus goes back to the button unless the reader moved it elsewhere
  if (sheet.value?.contains(document.activeElement) || document.activeElement === document.body) opener.value?.focus();
});

onMounted(() => {
  // set here because Vue's attribute types do not know `popover` yet; until then CSS keeps the sheet hidden
  if (sheet.value) sheet.value.popover = 'auto';
});

const pop = new Spring(1, 420, 11);
const s = ref(1);
const wakeUp = useFrame((dt) => {
  s.value = pop.step(dt);
  return !pop.settled;
});

/** Runs on `change` and after a pick: a date gets the stamp, a cleared field a puff of dust. */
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

function open(): void {
  if (props.disabled) return;
  const box = picker.show();
  cal.value?.focus();
  if (!box) return;
  // the field ducks as the sheet leaves it; speed lines streak off the sheet's sides, シュッ
  pop.v = -3;
  wakeUp();
  for (const side of [-1, 1]) speedLines(box.x + (side * box.w) / 2 + side * 14, box.y, { n: 9, dir: side < 0 ? Math.PI : 0, len: 84, spread: box.h * 0.42, life: 0.36 });
  sfx('shu', box.x + box.w / 2 + 56, box.y + (picker.above.value ? 1 : -1) * box.h * 0.18, { size: 30, rot: 0.12 });
}

function pick(day: string): void {
  model.value = day;
  picker.hide();
  opener.value?.focus();
  void nextTick(stamp);
}

/** Alt+↓ and F4 open the browser's own picker; with a mouse they open the kit's instead. */
function key(e: KeyboardEvent): void {
  if (!((e.altKey && e.key === 'ArrowDown') || e.key === 'F4') || !matchMedia(MOUSE).matches) return;
  e.preventDefault();
  open();
}
</script>

<template>
  <div class="m-control m-date">
    <canvas ref="back" class="m-back" aria-hidden="true" />
    <label v-if="props.label" class="text" :for="id">{{ props.label }}</label>
    <div class="box" :style="{ '--s': s }">
      <input
        :id="id"
        ref="input"
        v-model="model"
        v-bind="$attrs"
        type="date"
        :name="props.name"
        :min="props.min"
        :max="props.max"
        :disabled="props.disabled"
        @change="stamp"
        @keydown="key"
      />
      <button
        ref="opener"
        type="button"
        class="opener"
        :aria-label="props.pickerLabel"
        aria-haspopup="dialog"
        :aria-expanded="picker.open.value"
        :disabled="props.disabled"
        @click="open"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
          <path class="mark" d="M9 15.5l2 2 4-4.5" />
        </svg>
      </button>
    </div>
    <div ref="sheet" role="dialog" :aria-label="props.pickerLabel" class="sheet">
      <MCalendar ref="cal" :model-value="model" v-bind="calendar" @update:model-value="pick" />
    </div>
  </div>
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
.box {
  position: relative;
  display: flex;
  transform: scale(var(--s));
}
input {
  /* the browser's picker and its icon follow the kit's theme, not only the page's */
  color-scheme: var(--m-scheme);
  flex: 1;
  min-width: 0;
  min-height: 48px;
  padding: 10px 16px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: var(--m-r);
  background: var(--m-card);
  box-shadow: var(--m-sh);
  font: inherit;
  color: inherit;
  outline: none;
}
input:focus-visible {
  border-color: var(--m-acc);
  box-shadow: 6px 7px 0 var(--m-acc);
}
input:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
/* Covers the input's right end, where browsers draw their own calendar icon (Firefox's cannot be hidden with CSS),
   so a mouse always opens the kit's calendar. Touch screens keep the system picker and never show this button. */
.opener {
  position: absolute;
  top: 50%;
  right: 7px;
  display: none;
  place-items: center;
  width: 40px;
  height: 36px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: var(--m-card);
  color: inherit;
  cursor: pointer;
  translate: 0 -50%;
}
.opener:hover:not(:disabled) .mark {
  stroke: var(--m-acc);
}
.opener:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.opener svg {
  width: 24px;
  height: 24px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
@media (hover: hover) and (pointer: fine) {
  .opener {
    display: grid;
  }
  input::-webkit-calendar-picker-indicator {
    display: none;
  }
}
.sheet:not(:popover-open) {
  display: none;
}
.sheet {
  position: fixed;
  inset: auto;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  overflow: visible;
  /* the entrance (see usePopover): flies out of the field's side, grows with an overshoot, untwists */
  --side: calc(1 - 2 * var(--m-flip, 0));
  --t: calc(1 - var(--m-pop, 1));
  transform-origin: 24px calc(var(--m-flip, 0) * 100%);
  translate: 0 calc(var(--t) * var(--side) * -28px);
  scale: calc(1 - var(--t) * 0.55);
  rotate: calc(var(--t) * var(--side) * -7deg);
  opacity: clamp(0, var(--m-pop, 1) * 4, 1);
}
</style>
