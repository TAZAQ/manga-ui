<script setup lang="ts">
import { ref } from 'vue';
import { MCheckbox } from 'vue-manga-ui';

const remember = ref(false);
</script>

<template>
  <MCheckbox v-model="remember" name="remember">Remember me</MCheckbox>
</template>
