<script setup lang="ts">
import { ref } from 'vue';
import { MCalendar } from 'vue-manga-ui';

const day = ref('2026-12-01');
</script>

<template>
  <div class="col">
    <MCalendar v-model="day" min="2026-01-01" max="2027-12-31" />
    <p>v-model: <code>{{ day || "''" }}</code></p>
  </div>
</template>
