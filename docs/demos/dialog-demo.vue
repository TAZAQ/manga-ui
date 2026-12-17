<script setup lang="ts">
import { ref } from 'vue';
import { MButton, dialog, type DialogResult } from 'vue-manga-ui';

const last = ref<DialogResult>();

async function board(): Promise<void> {
  last.value = await dialog.open({ title: 'Board the night train?', text: 'It leaves at midnight.' });
}
async function remove(): Promise<void> {
  last.value = await dialog.open({ title: 'Delete this chapter?', text: 'This cannot be undone.', tone: 'danger', confirm: 'Delete', cancel: 'Keep it' });
}
async function rename(): Promise<void> {
  last.value = await dialog.open({
    title: 'Rename chapter',
    confirm: 'Save',
    cancel: 'Cancel',
    input: { label: 'Chapter title', value: 'The last stop', validate: (v) => (v.trim().length < 3 ? 'At least 3 characters.' : undefined) },
  });
}
</script>

<template>
  <div class="col">
    <div class="row">
      <MButton variant="secondary" @click="board">Ask</MButton>
      <MButton variant="secondary" @click="remove">Delete</MButton>
      <MButton variant="secondary" @click="rename">Rename</MButton>
    </div>
    <output>{{ last ? JSON.stringify(last) : 'Pick one' }}</output>
  </div>
</template>
