<script setup lang="ts">
import { ref } from 'vue';
import { MRating } from 'manga-vfx-ui';

const stars = ref(0);
</script>

<template>
  <MRating v-model="stars" label="Rating" name="rating" />
</template>
