<script setup lang="ts">
import { at, burst, puff, shards, slash, sparkle, speedLines, splash, sfx, ticks, wobble } from 'manga-vfx-ui';
import { MButton } from 'manga-vfx-ui';

const effects: Record<string, (x: number, y: number) => void> = {
  burst: (x, y) => {
    burst(x, y - 70, { r: 50 });
  },
  puff: (x, y) => {
    puff(x, y - 60, { size: 16 });
  },
  shards: (x, y) => {
    shards(x, y - 30, { n: 9, size: 7 });
  },
  splash: (x, y) => {
    splash(x, y - 30, { w: 50, h: 36 });
  },
  slash: (x, y) => {
    slash(x, y - 60);
  },
  speedLines: (x, y) => {
    speedLines(x - 60, y - 50, { dir: Math.PI });
  },
  ticks: (x, y) => {
    ticks(x, y - 40, { dir: -Math.PI / 2, n: 5 });
  },
  wobble: (x, y) => {
    wobble(x, y - 50);
  },
  sparkle: (x, y) => {
    sparkle(x, y - 60, { r: 18 });
  },
  'sfx(don)': (x, y) => {
    sfx('don', x, y - 70, { size: 56 });
  },
  'sfx(gogo, dotted)': (x, y) => {
    sfx('gogo', x, y - 70, { size: 44, style: 'dotted' });
  },
};
function fire(e: MouseEvent, name: string): void {
  const c = at(e.currentTarget as Element);
  effects[name]?.(c.x, c.y);
}
</script>

<template>
  <div class="row">
    <MButton v-for="(_, name) in effects" :key="name" variant="secondary" @click="fire($event, name)">{{ name }}</MButton>
  </div>
</template>
