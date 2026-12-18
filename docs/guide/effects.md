---
title: Canvas Effects and Spring Animations for Vue 3
description: Add manga lettering, impact bursts, smoke, and speed lines to Vue components with the Manga UI effects engine and shared animation clock.
---

<script setup>
import Playground from './EffectsPlayground.vue';
</script>

# Effects engine

Everything the components throw is exported, so your own elements can hit just as hard.

<div class="m-stage"><ClientOnly><Playground /></ClientOnly></div>

```ts
import { at, burst, puff, sfx } from 'vue-manga-ui';

function onLike(e: MouseEvent) {
  const c = at(e.currentTarget as Element); // page coordinates of the element's center
  burst(c.x, c.y, { r: 60 });
  puff(c.x - 30, c.y + 10, { vx: -40 });
  sfx('don', c.x, c.y - 60, { size: 56 });
}
```

| Export | What it is |
|---|---|
| `puff`, `burst`, `shards`, `splash`, `slash`, `speedLines`, `ticks`, `wobble`, `sparkle` | drawn effects at page coordinates |
| `sfx(word, x, y, { size, style })` | sound-effect lettering: `'don' \| 'kachi' \| 'zuza' \| 'pon' \| 'gogo' \| 'shu'` or any text; styles `solid`, `hollow`, `dotted` |
| `spawn(life, draw)` | your own effect: `draw(ctx, progress, seconds)` every frame |
| `Spring` | `new Spring(x, stiffness, damping)`; set `.to`, call `.step(dt)` |
| `useSquash(elRef)`, `useFrame(step)`, `useBackLayer(canvasRef)` | composables the components are built from |
| `clock`, `advance`, `later`, `setSeed` | the shared clock; pause it and step frames for tests or frame-by-frame review |
