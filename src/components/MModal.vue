<script setup lang="ts">
/**
 * A modal that cuts in like an anime insert shot: a slanted band slides across a screen of speed lines with シュッ
 * and slides out the other way. `danger` paints it red, rumbles ゴゴゴ and shakes; `fullscreen` opens the band to
 * the whole browser window. Underneath is a native `<dialog>` opened with `showModal()`: it sits above everything
 * without a z-index, focus stays inside, Escape and ✕ close it, a click on the backdrop does nothing, focus returns
 * to the button that opened it, and the page holds still. A ready Yes/No question is `MDialog`.
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import { later } from '../core/clock';
import { useFrame } from '../core/composables';
import { at, calm, raiseFront, speedLines, type Point } from '../core/fx';
import { rnd } from '../core/math';
import { sfx } from '../core/sfx';
import { Spring } from '../core/spring';
import type { ModalExpose } from './expose';
import { lockScroll } from './scroll';

defineOptions({ name: 'MModal', inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Heading, and the dialog's accessible name. */
    title: string;
    /** `danger` is for destructive actions: red, a rumble and a shake. */
    tone?: 'default' | 'danger';
    /** Fill the whole browser window. */
    fullscreen?: boolean;
    /** Escape and the ✕ button close it; turn off for a question that must be answered. */
    dismissible?: boolean;
    /** Accessible name of the ✕ button. */
    closeLabel?: string;
  }>(),
  { tone: 'default', fullscreen: false, dismissible: true, closeLabel: 'Close' },
);
const emit = defineEmits<{
  /** It has slid out and the dialog is closed. */
  closed: [];
}>();
/** Open state. */
const model = defineModel<boolean>({ default: false });
defineSlots<{
  /** Content: text, fields, buttons. */
  default?: () => unknown;
}>();

const dlg = ref<HTMLDialogElement | null>(null);
const panel = ref<HTMLElement | null>(null);
const titleId = useId();
const shown = ref(false);
const danger = computed(() => props.tone === 'danger');
const pop = new Spring(0, 210, 21);
const out = new Spring(0, 260, 26);
let shakeT = 0;
let seq = 0;
let trigger: Element | null = null;
const noop = (): void => undefined;
let unlock = noop;

const paint = (): void => {
  const s = dlg.value?.style;
  if (!s) return;
  s.setProperty('--pop', pop.x.toFixed(4));
  s.setProperty('--out', out.x.toFixed(4));
  s.setProperty('--sx', shakeT > 0 ? `${(rnd(-1, 1) * 26 * shakeT).toFixed(1)}px` : '0px');
};
const wakeUp = useFrame((dt) => {
  pop.step(dt);
  out.step(dt);
  shakeT = Math.max(0, shakeT - dt);
  paint();
  return !(pop.settled && out.settled) || shakeT > 0;
});

/** Shake the panel: a "no" (a field that did not pass, Escape on a question that must be answered). */
function shake(): void {
  if (calm()) return;
  shakeT = 0.4;
  wakeUp();
}

function enter(box: Point): void {
  const top = box.y - box.h / 2;
  const left = box.x - box.w / 2;
  if (props.fullscreen) sfx('shu', left + box.w - 130, top + 90, { size: 54, rot: -0.08, life: 0.8 });
  else {
    for (const f of [0.3, 0.62, 0.9]) for (const y of [top - 24, top + box.h + 24]) speedLines(left + box.w * f, y, { n: 4, dir: 0, len: 150, spread: 14, life: 0.4 });
    sfx('shu', left + 90, top - 10, { size: 54, rot: -0.08, life: 0.8 });
  }
  if (!danger.value) return;
  sfx('gogo', left + box.w * 0.22, top + (props.fullscreen ? 140 : -40), { size: 50, rot: 0.1, life: 1.6 });
  later(180, shake);
}

async function open(): Promise<void> {
  const n = ++seq;
  if (shown.value) {
    // opened again while sliding out: slide back in
    out.to = 0;
    wakeUp();
    return;
  }
  shown.value = true;
  await nextTick();
  const d = dlg.value;
  const p = panel.value;
  if (n !== seq || !d || !p) return;
  trigger = document.activeElement;
  d.showModal();
  unlock = lockScroll();
  pop.set(1);
  out.set(0);
  paint();
  const box = at(p);
  if (!calm()) {
    pop.set(0);
    pop.to = 1;
    paint();
    wakeUp();
  }
  enter(box);
  raiseFront();
}

function done(): void {
  unlock();
  unlock = noop;
  shown.value = false;
  const d = dlg.value;
  if (d?.open) d.close();
  // browsers return focus on close(); this covers the ones that do not
  const focus = document.activeElement;
  if (trigger instanceof HTMLElement && trigger.isConnected && (!focus || focus === document.body || d?.contains(focus))) trigger.focus();
  trigger = null;
  emit('closed');
}

function close(): void {
  if (!shown.value) return;
  const n = ++seq;
  const p = panel.value;
  if (calm() || !p) {
    done();
    return;
  }
  const box = at(p);
  out.to = 1;
  wakeUp();
  speedLines(box.x - box.w / 2 + 40, box.y, { n: 10, dir: Math.PI, len: 160, spread: Math.min(box.h * 0.35, 160), life: 0.35 });
  later(240, () => {
    if (n === seq) done();
  });
}

function dismiss(): void {
  if (props.dismissible) model.value = false;
  else shake();
}
function onCancel(e: Event): void {
  e.preventDefault();
  dismiss();
}
// a <form method="dialog"> inside closes the dialog by itself
function onNativeClose(): void {
  // A queued close can arrive after the parent has already reopened the dialog.
  if (!shown.value || dlg.value?.open) return;
  seq++;
  model.value = false;
  done();
}

watch(model, (v) => {
  if (v) void open();
  else close();
});
onMounted(() => {
  if (model.value) void open();
});
onBeforeUnmount(() => {
  unlock();
});

defineExpose({ shake } satisfies ModalExpose);
</script>

<template>
  <dialog
    ref="dlg"
    v-bind="$attrs"
    class="m-control m-modal"
    :class="{ fs: fullscreen, danger }"
    :aria-labelledby="titleId"
    @cancel="onCancel"
    @close="onNativeClose"
  >
    <template v-if="shown">
      <div class="veil" aria-hidden="true" />
      <div class="track">
        <div ref="panel" class="panel">
          <div class="inner">
            <h2 :id="titleId" class="title">{{ title }}</h2>
            <button v-if="dismissible" type="button" class="x" :aria-label="closeLabel" @click="dismiss">✕</button>
            <div class="body">
              <slot />
            </div>
          </div>
        </div>
      </div>
    </template>
  </dialog>
</template>

<style scoped>
/* Keep fixed headers in place while the dialog owns the only visible scrollbar. */
:global(:root.m-modal-lock) {
  overflow-y: hidden;
}
@supports (scrollbar-gutter: stable) {
  :global(:where(:root.m-modal-gutter)) {
    scrollbar-gutter: stable;
  }
}

/* A band taller than the screen scrolls with the whole dialog: no scroller inside it would clip a pressed button,
   a shadow or a burst. */
.m-modal {
  --tone: var(--m-ink);
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  overflow: hidden auto;
  overscroll-behavior: contain;
}
.m-modal.danger {
  --tone: var(--m-danger);
}
.m-modal::backdrop {
  background: transparent;
}
/* speed lines run across a dark screen; --m-fx-ink stays dark in both themes */
.veil {
  position: fixed;
  inset: 0;
  background:
    repeating-linear-gradient(0deg, transparent 0 41px, color-mix(in srgb, var(--m-fx-fill) 24%, transparent) 41px 43px),
    repeating-linear-gradient(0deg, transparent 0 23px, color-mix(in srgb, var(--m-fx-fill) 14%, transparent) 23px 24px),
    repeating-linear-gradient(0deg, transparent 0 67px, color-mix(in srgb, var(--m-fx-fill) 30%, transparent) 67px 70px),
    color-mix(in srgb, var(--m-fx-ink) 74%, transparent);
  opacity: clamp(0, var(--pop, 1) * 2 - var(--out, 0) * 2, 1);
}
/* clip, not hidden: the band sliding in and the bursts past the screen's sides can never be scrolled to */
.track {
  position: relative;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  min-height: 100%;
  /* the slant lifts the band's ends by tan(5deg) of half the screen, plus the colored stripes */
  padding-block: calc(4.4vw + 28px);
  overflow-x: clip;
}
.panel {
  position: relative;
  display: flex;
  margin-block: auto;
  padding: 36px max(24px, 8vw);
  border-block: 7px solid var(--m-ink);
  background: var(--m-card);
  color: var(--m-ink);
  box-shadow:
    0 -14px 0 var(--tone),
    0 14px 0 var(--tone);
  translate: calc((1 - var(--pop, 1)) * 110% - var(--out, 0) * 110% + var(--sx, 0px)) 0;
  transform: skewY(-5deg);
}
.inner {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
  align-items: center;
  gap: 14px 36px;
  width: 100%;
  max-width: 980px;
  margin: 0 auto;
  transform: skewY(5deg);
}
.title {
  margin: 0;
  border: 0;
  padding: 0;
  font: var(--m-font-display);
  font-size: clamp(34px, 6vw, 64px);
  line-height: 0.95;
  letter-spacing: 0;
  color: var(--tone);
}
/* a docs theme's heading ornaments stay out */
.title::before {
  content: none;
}
.x {
  position: absolute;
  top: -8px;
  right: 0;
  width: 40px;
  height: 40px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: 50%;
  background: var(--m-card);
  color: var(--m-ink);
  font-size: 18px;
  font-weight: 900;
  cursor: pointer;
}
.body {
  padding-right: 48px;
}
@media (max-width: 640px) {
  .inner {
    grid-template-columns: minmax(0, 1fr);
  }
  .title {
    padding-right: 52px;
  }
  .body {
    padding-right: 0;
  }
}

.fs .track {
  height: 100%;
  padding: 0;
}
.fs .panel {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 24px max(24px, 6vw);
  border: 0;
  box-shadow: none;
  translate: calc(var(--sx, 0px) - var(--out, 0) * 110%) 0;
  transform: none;
  clip-path: inset(calc((1 - min(var(--pop, 1), 1)) * 46%) 0);
}
.fs .inner {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 18px;
  max-width: none;
  transform: none;
}
.fs .title {
  padding-right: 52px;
  font-size: clamp(28px, 4vw, 44px);
}
.fs .x {
  top: 0;
}
/* fullscreen content scrolls under its title; the padding is room for a pressed button and the hard shadows */
.fs .body {
  flex: 1;
  min-height: 0;
  margin: -20px;
  padding: 20px;
  overflow: auto;
  overscroll-behavior: contain;
}
</style>
