<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import { MButton, MCheckbox, MRating, MSlider, MToast, MToggle, MTooltip } from 'manga-vfx-ui';

const on = ref(true);
const power = ref(70);
const ready = ref(false);
const stars = ref(3);
const toast = useTemplateRef('toast');
</script>

<template>
  <div class="col">
    <div class="row">
      <MButton @click="toast?.show('ドドドドド!')">Confirm</MButton>
      <MButton variant="secondary">Cancel</MButton>
      <MToggle v-model="on" label="Menace" />
      <MTooltip text="It was me, the tooltip!" />
    </div>
    <div class="row">
      <MSlider v-model="power" label="Power" unit="%" />
      <MCheckbox v-model="ready">I am ready</MCheckbox>
      <MRating v-model="stars" label="Rating" />
    </div>
    <MToast ref="toast" />
  </div>
</template>
