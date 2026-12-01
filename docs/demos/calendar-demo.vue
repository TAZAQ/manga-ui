<script setup lang="ts">
import { ref } from 'vue';
import { MCalendar, MRadio } from 'vue-manga-ui';

const day = ref('2026-12-01');
const locale = ref('en-US');
const locales = [
  { value: 'en-US', label: 'en-US' },
  { value: 'ru', label: 'ru' },
  { value: 'de', label: 'de' },
  { value: 'ja', label: 'ja' },
];
</script>

<template>
  <div class="col">
    <MRadio v-model="locale" :options="locales" label="Locale" />
    <MCalendar v-model="day" :locale="locale" min="2026-01-01" max="2027-12-31" />
    <p>v-model: <code>{{ day || "''" }}</code></p>
  </div>
</template>
