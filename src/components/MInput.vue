<script setup lang="ts">
/** A text field that kicks up a puff of dust from the caret on every key. Extra attributes go to the native input. */
import { ref } from 'vue';
import { at, puff } from '../core/fx';
import { rnd } from '../core/math';

defineOptions({ name: 'MInput', inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    /** Visible label. */
    label?: string;
    /** Hint shown while the field is empty. */
    placeholder?: string;
    /** Native input type. */
    type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url' | 'number';
    /** Disables the field. */
    disabled?: boolean;
    /** Form field name. */
    name?: string;
  }>(),
  { label: '', placeholder: '', type: 'text', disabled: false },
);
/** Field text. */
const model = defineModel<string>({ default: '' });

const input = ref<HTMLInputElement | null>(null);
let measure: CanvasRenderingContext2D | null = null;

/** Where the caret is, in page coordinates. */
function caret(el: HTMLInputElement): { x: number; y: number } {
  const c = at(el, 0, 0.5);
  const cs = getComputedStyle(el);
  measure ??= document.createElement('canvas').getContext('2d');
  if (!measure) return { x: c.x, y: c.y };
  measure.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const before = el.type === 'password' ? '•'.repeat(el.selectionStart ?? 0) : el.value.slice(0, el.selectionStart ?? el.value.length);
  const x = parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) + measure.measureText(before).width - el.scrollLeft;
  return { x: c.x + Math.min(x, c.w - 8), y: c.y };
}

function kick(): void {
  const el = input.value;
  if (!el) return;
  const c = caret(el);
  puff(c.x, c.y + 6, { size: rnd(5, 7.5), n: 3, vx: rnd(-14, 14), vy: -26, life: 0.55 });
}
</script>

<template>
  <label class="m-control m-input">
    <span v-if="props.label" class="text">{{ props.label }}</span>
    <input
      ref="input"
      v-model="model"
      v-bind="$attrs"
      :type="props.type"
      :name="props.name"
      :placeholder="props.placeholder"
      :disabled="props.disabled"
      @input="kick"
    />
  </label>
</template>

<style scoped>
.m-input {
  display: inline-flex;
  flex-direction: column;
  gap: 8px;
  width: min(320px, 100%);
}
.text {
  font-weight: 700;
}
input {
  padding: 12px 16px;
  border: var(--m-bw) solid var(--m-ink);
  border-radius: var(--m-r);
  background: var(--m-card);
  box-shadow: var(--m-sh);
  font: inherit;
  color: inherit;
  outline: none;
}
input::placeholder {
  color: var(--m-dim);
}
input:focus-visible {
  border-color: var(--m-acc);
  box-shadow: 6px 7px 0 var(--m-acc);
}
input:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
</style>
