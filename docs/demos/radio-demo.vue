<script setup lang="ts">
import { ref } from 'vue';
import { MRadio } from 'manga-vfx-ui';

const plan = ref('free');
const plans = [
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Team' },
];
</script>

<template>
  <MRadio v-model="plan" :options="plans" label="Plan" />
</template>
