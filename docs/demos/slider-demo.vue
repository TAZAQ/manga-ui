<script setup lang="ts">
import { ref } from 'vue';
import { MSlider } from 'vue-manga-ui';

const volume = ref(30);
</script>

<template>
  <MSlider v-model="volume" label="Volume" unit="%" name="volume" />
</template>
