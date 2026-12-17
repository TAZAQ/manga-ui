<script setup lang="ts">
/**
 * A ready-made question on an `MModal` cut-in: a title, a line of text, Yes and No, and optionally a field your
 * `validate` must pass before it lets go. Usually opened from code: `await dialog.open({ title: 'Delete it?' })`
 * (`this.$dialog.open` in templates) resolves to `{ confirmed, canceled, closed, value }`; `closed` means ✕ or
 * Escape and always comes with `canceled`. It is an `alertdialog`; a danger one puts the focus on No.
 */
import { computed, ref, useId, useTemplateRef, watch } from 'vue';
import type { DialogOptions, DialogResult } from './dialog';
import type { ModalExpose } from './expose';
import MButton from './MButton.vue';
import MInput from './MInput.vue';
import MModal from './MModal.vue';

defineOptions({ name: 'MDialog', inheritAttrs: false });

const props = withDefaults(defineProps<DialogOptions>(), { text: '', confirm: 'Yes', cancel: 'No', tone: 'default', dismissible: true, closeLabel: 'Close' });
const emit = defineEmits<{
  /** How it ended, sent as it starts to close. */
  result: [result: DialogResult];
  /** It has slid out and the dialog is closed. */
  closed: [];
}>();
/** Open state. */
const model = defineModel<boolean>({ default: false });
const CLOSED: DialogResult = { confirmed: false, canceled: true, closed: true };
const modal = useTemplateRef<ModalExpose>('modal');
const textId = useId();
const errId = useId();
const danger = computed(() => props.tone === 'danger');
const value = ref(props.input?.value ?? '');
const error = ref('');
let tried = false;
let answer: DialogResult | undefined;

function check(): boolean {
  error.value = props.input?.validate?.(value.value) ?? '';
  return !error.value;
}
function onInput(): void {
  if (tried) check();
}
function reply(r: DialogResult): void {
  answer = r;
  model.value = false;
}
function submit(): void {
  tried = true;
  if (!props.input) reply({ confirmed: true, canceled: false, closed: false });
  else if (check()) reply({ confirmed: true, canceled: false, closed: false, value: value.value });
  else modal.value?.shake();
}

watch(model, (open) => {
  if (open) {
    value.value = props.input?.value ?? '';
    error.value = '';
    tried = false;
    answer = undefined;
  } else emit('result', answer ?? CLOSED);
});
</script>

<template>
  <MModal
    ref="modal"
    v-model="model"
    :title="title"
    :tone="tone"
    :dismissible="dismissible"
    :close-label="closeLabel"
    role="alertdialog"
    :aria-describedby="text ? textId : undefined"
    @closed="emit('closed')"
  >
    <form v-bind="$attrs" class="m-dialog" novalidate @submit.prevent="submit">
      <p v-if="text" :id="textId" class="text">{{ text }}</p>
      <template v-if="input">
        <MInput
          v-model="value"
          :label="input.label"
          :placeholder="input.placeholder ?? ''"
          autofocus
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? errId : undefined"
          @input="onInput"
        />
        <p v-if="error" :id="errId" class="err">{{ error }}</p>
      </template>
      <div class="actions">
        <MButton v-if="cancel !== false" variant="secondary" :autofocus="(danger && !input) || undefined" @click="reply({ confirmed: false, canceled: true, closed: false })">
          {{ cancel }}
        </MButton>
        <MButton type="submit" :autofocus="(!danger && !input) || undefined">{{ confirm }}</MButton>
      </div>
    </form>
  </MModal>
</template>

<style scoped>
.m-dialog {
  display: grid;
  gap: 14px;
}
.text,
.err {
  margin: 0;
}
.err {
  color: var(--m-danger);
  font-weight: 700;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding-top: 6px;
}
</style>
