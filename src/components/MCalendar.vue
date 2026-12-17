<script setup lang="ts">
/**
 * A month calendar. The picked day pops on a spring; flipping the month whooshes past the card's edges; opened
 * from `MDate` the days sweep in as a wave. Month and weekday names, the full date read to screen readers and the
 * first day of the week come from `locale`: by default the page's `<html lang>`, else the browser's language. Keyboard as in the WAI-ARIA date picker: arrows move by day and week, Page Up/Down by month (with Shift
 * by year), Home/End to the week's ends, Enter or Space picks. The value is `YYYY-MM-DD`, like `MDate`.
 */
import { computed, nextTick, ref, useId, watch } from 'vue';
import { useFrame } from '../core/composables';
import { at, speedLines, ticks } from '../core/fx';
import { Spring } from '../core/spring';
import { addDays, addMonths, clampDate, monthGrid, parse, pickLocale, today, weekStart } from './calendar';
import type { CalendarExpose } from './expose';

defineOptions({ name: 'MCalendar' });

const props = withDefaults(
  defineProps<{
    /** Earliest day that can be picked, `YYYY-MM-DD`. */
    min?: `${number}-${number}-${number}`;
    /** Latest day that can be picked, `YYYY-MM-DD`. */
    max?: `${number}-${number}-${number}`;
    /** Language of month and weekday names and the week's first day (BCP 47: `ru`, `en-GB`, `he`). Default: `<html lang>`, else the browser's. */
    locale?: string;
    /** Accessible name of the previous-month button. */
    prevLabel?: string;
    /** Accessible name of the next-month button. */
    nextLabel?: string;
  }>(),
  { prevLabel: 'Previous month', nextLabel: 'Next month' },
);
/** The picked day as `YYYY-MM-DD`; `''` while none is. */
const model = defineModel<string>({ default: '' });

const uid = useId();
const root = ref<HTMLElement | null>(null);

const lang = computed(() => pickLocale(props.locale, typeof document === 'undefined' ? '' : document.documentElement.lang));
const first = computed(() => weekStart(lang.value));
const fmt = (o: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => new Intl.DateTimeFormat(lang.value, { ...o, timeZone: 'UTC' });
const f = computed(() => ({ month: fmt({ month: 'long', year: 'numeric' }), full: fmt({ dateStyle: 'full' }), short: fmt({ weekday: 'short' }), long: fmt({ weekday: 'long' }) }));
const name = (kind: 'month' | 'full' | 'short' | 'long', day: string): string => f.value[kind].format(parse(day));
const dayId = (day: string): string => `${uid}-${day}`;

const now = ref(today());
/** The day keyboard focus sits on; its month is the one shown. */
const active = ref(clampDate(parse(model.value) ? model.value : now.value, props.min, props.max));
watch([model, () => props.min, () => props.max], ([v, min, max], [previous]) => {
  active.value = clampDate(v !== previous && parse(v) ? v : active.value, min, max);
});

const month = computed(() => active.value.slice(0, 7));
const days = computed(() => monthGrid(`${month.value}-01`, first.value));
const weeks = computed(() => Array.from({ length: 6 }, (_, w) => days.value.slice(w * 7, w * 7 + 7)));
const weekdays = computed(() => days.value.slice(0, 7).map((d) => ({ short: name('short', d), long: name('long', d) })));
const blocked = (day: string): boolean => (props.min !== undefined && day < props.min) || (props.max !== undefined && day > props.max);
/** Whether the month `n` (±1) away still holds a day that can be picked. */
const canFlip = (n: number): boolean => !blocked(n > 0 ? addMonths(`${month.value}-01`, 1) : addDays(`${month.value}-01`, -1));
/** How many days `d` is past the first day of its week. */
const intoWeek = (d: string): number => ((parse(d)?.getUTCDay() ?? 0) - first.value + 7) % 7;

/** Everything a day cell shows, in one place (a range picker adds its own states here). */
function cell(day: string): { out: boolean; picked: boolean; today: boolean; blocked: boolean } {
  return { out: day.slice(0, 7) !== month.value, picked: day === model.value, today: day === now.value, blocked: blocked(day) };
}

const pop = new Spring(1, 420, 11);
const wakeUp = useFrame((dt) => {
  // Only the picked button scales. Keep frame updates out of the 42-day render.
  root.value?.style.setProperty('--m-day-scale', String(pop.step(dt)));
  return !pop.settled;
});

function focusActive(): void {
  // a page left open past midnight: today moves on, and the active day with it while it still sat on today
  const t = today();
  if (t !== now.value) {
    if (active.value === now.value) active.value = clampDate(t, props.min, props.max);
    now.value = t;
  }
  void nextTick(() => document.getElementById(dayId(active.value))?.focus());
}

function pick(day: string): void {
  if (blocked(day)) return;
  active.value = day;
  model.value = day;
  pop.v = -7;
  wakeUp();
  void nextTick(() => {
    const el = document.getElementById(dayId(day));
    if (el) {
      const c = at(el);
      ticks(c.x + c.w / 2, c.y - c.h / 2, { n: 3, r: 8, len: 6 });
    }
  });
}

function flip(n: number): void {
  if (!canFlip(n)) return;
  active.value = clampDate(addMonths(active.value, n), props.min, props.max);
  if (!root.value) return;
  const c = at(root.value);
  const side = n > 0 ? 1 : -1;
  speedLines(c.x - (side * c.w) / 2 - side * 6, c.y, { n: 5, dir: side > 0 ? Math.PI : 0, len: 40, spread: c.h * 0.35, life: 0.3 });
}

const STEP: Partial<Record<string, (d: string, shift: boolean) => string>> = {
  ArrowLeft: (d) => addDays(d, -1),
  ArrowRight: (d) => addDays(d, 1),
  ArrowUp: (d) => addDays(d, -7),
  ArrowDown: (d) => addDays(d, 7),
  PageUp: (d, shift) => addMonths(d, shift ? -12 : -1),
  PageDown: (d, shift) => addMonths(d, shift ? 12 : 1),
  Home: (d) => addDays(d, -intoWeek(d)),
  End: (d) => addDays(d, 6 - intoWeek(d)),
};

function key(e: KeyboardEvent): void {
  const step = STEP[e.key];
  if (!step) return;
  e.preventDefault();
  active.value = clampDate(step(active.value, e.shiftKey), props.min, props.max);
  focusActive();
}

defineExpose({ focus: focusActive } satisfies CalendarExpose);
</script>

<template>
  <div ref="root" class="m-control m-calendar" role="group" :aria-labelledby="`${uid}-m`">
    <div class="head">
      <button type="button" class="nav" :aria-label="props.prevLabel" :disabled="!canFlip(-1)" @click="flip(-1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
      </button>
      <span :id="`${uid}-m`" class="month" aria-live="polite">{{ name('month', `${month}-01`) }}</span>
      <button type="button" class="nav" :aria-label="props.nextLabel" :disabled="!canFlip(1)" @click="flip(1)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
      </button>
    </div>
    <!-- divs with grid roles, not a <table>: pages often style every table, and those rules would leak in -->
    <div role="grid" :aria-labelledby="`${uid}-m`" @keydown="key">
      <div class="week" role="row">
        <span v-for="w in weekdays" :key="w.long" class="wd" role="columnheader" :aria-label="w.long">{{ w.short }}</span>
      </div>
      <div v-for="(week, r) in weeks" :key="week[0]" class="week" role="row">
        <span v-for="(day, c) in week" :key="day" role="gridcell" :aria-selected="cell(day).picked" :style="{ '--r': r, '--c': c }">
          <button
            :id="dayId(day)"
            type="button"
            class="day"
            :class="{ out: cell(day).out, picked: cell(day).picked, today: cell(day).today }"
            :tabindex="day === active ? 0 : -1"
            :aria-label="name('full', day)"
            :aria-current="cell(day).today ? 'date' : undefined"
            :aria-disabled="cell(day).blocked || undefined"
            @click="pick(day)"
          >
            {{ Number(day.slice(8)) }}
          </button>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.m-calendar {
  display: inline-block;
  padding: 14px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: var(--m-r);
  background: var(--m-card);
  box-shadow: var(--m-sh);
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.month {
  font: var(--m-font-display);
  font-size: 17px;
}
.nav {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: 2px solid var(--m-ink);
  border-radius: 10px;
  background: var(--m-card);
  color: inherit;
  cursor: pointer;
}
.nav:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}
.nav svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.week {
  display: grid;
  grid-template-columns: repeat(7, 42px);
  justify-items: center;
}
.wd {
  padding: 4px 0 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--m-dim);
  text-transform: uppercase;
}
[role='gridcell'] {
  padding: 2px;
}
.day {
  width: 38px;
  height: 38px;
  padding: 0;
  border: 2px solid transparent;
  border-radius: 10px;
  background: none;
  font: inherit;
  font-variant-numeric: tabular-nums;
  color: inherit;
  cursor: pointer;
  /* The entrance wave: --m-reveal runs 0 → 1 while a popover opens (1 when unset). Each day starts by its distance
     from the corner nearest the field (--m-flip 1: the field is below), grows with a small overshoot. */
  --i: calc(var(--c) + var(--r) + var(--m-flip, 0) * (5 - 2 * var(--r)));
  --l: clamp(0, (var(--m-reveal, 1) - var(--i) * 0.05) / 0.4, 1);
  opacity: var(--l);
  --s: 1;
  transform: scale(calc(var(--s) * (var(--l) + sin(var(--l) * 180deg) * 0.35)));
}
.day:hover {
  border-color: var(--m-soft);
}
.day.out {
  color: var(--m-dim);
}
.day.today {
  border-color: var(--m-acc);
}
.day.picked {
  --s: var(--m-day-scale, 1);
  border-color: var(--m-ink);
  background: var(--m-pri);
  color: var(--m-on-pri);
  font-weight: 800;
  box-shadow: 2px 3px 0 var(--m-ink);
}
.day[aria-disabled='true'] {
  opacity: 0.35;
  text-decoration: line-through;
  cursor: not-allowed;
}
</style>
