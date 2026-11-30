<script setup lang="ts">
import { ref } from 'vue';
import { MToggle } from 'manga-vfx-ui';

const on = ref(false);
</script>

<template>
  <MToggle v-model="on" label="Notifications" name="notify" />
</template>
