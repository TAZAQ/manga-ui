<script setup lang="ts">
import { ref } from 'vue';
import { MInput } from 'vue-manga-ui';

const name = ref('');
</script>

<template>
  <MInput v-model="name" label="Name" placeholder="Type something" autocomplete="off" />
</template>
