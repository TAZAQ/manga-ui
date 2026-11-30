<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { MButton, MProgress } from 'vue-manga-ui';

const value = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;
function start(): void {
  clearInterval(timer);
  value.value = 0;
  timer = setInterval(() => {
    value.value = Math.min(1, value.value + Math.random() * 0.12);
    if (value.value >= 1) clearInterval(timer);
  }, 300);
}
onBeforeUnmount(() => {
  clearInterval(timer);
});
</script>

<template>
  <div class="col">
    <MProgress :value="value" label="Uploading" />
    <MButton variant="secondary" @click="start">Upload</MButton>
  </div>
</template>
