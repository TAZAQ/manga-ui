# Getting started

## Install

The kit is released on GitHub (not npm). Pick a release tarball or install straight from the repo:

```sh
# a release (recommended): see https://github.com/TAZAQ/manga-vfx-ui-kit/releases
npm i https://github.com/TAZAQ/manga-vfx-ui-kit/releases/download/v0.1.0/manga-vfx-ui-0.1.0.tgz
```

`vue@^3.5` is the only peer dependency. There are no runtime dependencies.

## Register

All at once — then use `<m-button>`, `<m-toggle>` … in any template:

```ts
import { createApp } from 'vue';
import MangaVfx from 'manga-vfx-ui';
import 'manga-vfx-ui/style.css';
import App from './App.vue';

createApp(App).use(MangaVfx).mount('#app');
```

Or import only what you use (tree-shakes):

```vue
<script setup lang="ts">
import { MButton } from 'manga-vfx-ui';
import 'manga-vfx-ui/style.css';
</script>

<template>
  <MButton @click="save">Confirm</MButton>
</template>
```

## Font (optional)

The kit's display type (buttons, tabs, toasts, lettering) is drawn in **M Udar**, the kit's own slanted caps face for Latin and Cyrillic. It ships as a separate stylesheet with a 16 KB font, so pages that skip it keep the system fonts:

```ts
import 'manga-vfx-ui/font.css';
```

See [the M Udar font](/guide/font) for the full character set.

## The rules every component follows

- **Native underneath.** Each control wraps a real `<button>`, `<input>` or radio group, so forms (`name`), keyboard and screen readers behave like native ones.
- **`v-model`** on every value control: toggle, checkbox, slider, input, radio, rating, tabs.
- **Effects are decoration.** They draw on a fixed canvas over the page that ignores the pointer and is hidden from assistive tech. With `prefers-reduced-motion: reduce` effects are skipped; the springs and state changes stay.
- **Idle is free.** One shared animation loop runs only while something is moving.

## Limits

- Effects fly over everything (the canvas sits at the top z-index), including modals.
- Bursts drawn *behind* a control are clipped by an ancestor with `overflow: hidden`.
- Sound-effect lettering draws Latin and Cyrillic in *M Udar* when `font.css` is imported; Japanese uses *Dela Gothic One* if the page loads it, otherwise the system's Japanese font.
