<script setup lang="ts">
import { ref } from 'vue';
import { MButton, MCheckbox, MDate, MInput, MModal, MRadio, MSlider, MToggle, dialog } from 'vue-manga-ui';

const open = ref(false);
const editor = ref(false);
const title = ref('The last stop');

const booking = ref(false);
const name = ref('');
const email = ref('');
const date = ref('');
const seat = ref('coach');
const seats = [
  { value: 'coach', label: 'Coach' },
  { value: 'sleeper', label: 'Sleeper' },
  { value: 'suite', label: 'Suite' },
];
const travelers = ref(1);
const windowSeat = ref(true);
const terms = ref(false);
const booked = ref('');

function book(): void {
  booked.value = `${name.value}: ${String(travelers.value)} × ${seat.value}, ${date.value}`;
  booking.value = false;
}

// a dialog over the dialog: it stacks on top by itself, no z-index
async function cancelBooking(): Promise<void> {
  if (name.value || email.value || date.value) {
    const { confirmed } = await dialog.open({ title: 'Drop the booking?', text: 'What you typed will be lost.', tone: 'danger', confirm: 'Drop it', cancel: 'Keep editing' });
    if (!confirmed) return;
  }
  name.value = email.value = date.value = '';
  booking.value = false;
}
</script>

<template>
  <div class="col">
    <div class="row">
      <MButton @click="open = true">Open modal</MButton>
      <MButton variant="secondary" @click="booking = true">Big form, confirm on cancel</MButton>
      <MButton variant="secondary" @click="editor = true">Fullscreen</MButton>
    </div>
    <output v-if="booked">Booked: {{ booked }}</output>
  </div>

  <MModal v-model="open" title="Next episode">
    <p>The night train leaves at midnight. Grab a seat by the window?</p>
    <MButton @click="open = false">Board</MButton>
  </MModal>

  <MModal v-model="booking" title="Book the night train">
    <!-- the browser checks `required` before submit fires -->
    <form class="booking" @submit.prevent="book">
      <p>Type something, then press Cancel: a confirmation dialog opens on top of this one.</p>
      <MInput v-model="name" label="Full name" name="name" autocomplete="name" required />
      <MInput v-model="email" label="Email" type="email" name="email" autocomplete="email" required />
      <MDate v-model="date" label="Departure" name="date" required />
      <MRadio v-model="seat" :options="seats" label="Seat" />
      <MSlider v-model="travelers" label="Travelers" :min="1" :max="8" />
      <MToggle v-model="windowSeat" label="Window seat" />
      <MCheckbox v-model="terms" name="terms">I accept the rules of the road</MCheckbox>
      <div class="row">
        <MButton type="submit" :disabled="!terms">Book</MButton>
        <MButton variant="secondary" @click="cancelBooking">Cancel</MButton>
      </div>
    </form>
  </MModal>

  <MModal v-model="editor" title="Edit chapter" fullscreen>
    <div class="col">
      <MInput v-model="title" label="Chapter title" />
      <MButton @click="editor = false">Save</MButton>
    </div>
  </MModal>
</template>

<style scoped>
.booking {
  display: grid;
  /* not auto: a native input's own width would push the column past a phone's screen */
  grid-template-columns: minmax(0, 1fr);
  gap: 20px;
  justify-items: start;
}
.booking .row {
  justify-content: flex-start;
}
</style>
