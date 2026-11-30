<script setup lang="ts">
import { useTemplateRef } from 'vue';
import { MButton, type ButtonExpose } from 'manga-vfx-ui';

const save = useTemplateRef<ButtonExpose>('save');
function onSave(): void {
  // pretend the request worked
  setTimeout(() => save.value?.done(), 400);
}
</script>

<template>
  <div class="row">
    <MButton ref="save" @click="onSave">Confirm</MButton>
    <MButton variant="secondary">Cancel</MButton>
  </div>
</template>
