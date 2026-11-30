<script setup lang="ts">
import { useTemplateRef } from 'vue';
import { MButton, MToast, type ToastExpose } from 'vue-manga-ui';

const toast = useTemplateRef<ToastExpose>('toast');
</script>

<template>
  <div class="col">
    <MButton variant="secondary" @click="toast?.show('Saved!')">Show toast</MButton>
    <MToast ref="toast" />
  </div>
</template>
