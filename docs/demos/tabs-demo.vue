<script setup lang="ts">
import { ref } from 'vue';
import { MTabs } from 'vue-manga-ui';

const tab = ref(0);
</script>

<template>
  <MTabs v-slot="{ tab: name }" v-model="tab" :tabs="['Home', 'Profile', 'Settings']" label="Sections">
    <p>{{ name }} panel</p>
  </MTabs>
</template>
