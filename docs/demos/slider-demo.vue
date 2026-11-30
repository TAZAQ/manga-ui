<script setup lang="ts">
import { ref } from 'vue';
import { MSlider } from 'manga-vfx-ui';

const volume = ref(30);
</script>

<template>
  <MSlider v-model="volume" label="Volume" unit="%" name="volume" />
</template>
