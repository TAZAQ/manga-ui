# Manga UI

**Vue 3 UI controls that react like anime.** At rest they are plain. Use one and it squashes and overshoots on springs and throws drawn effects around itself: smoke puffs, impact bursts, crystal shards, slashes, splashes and manga sound-effect lettering (ドン!, カチッ, ズザッ, ポン, ゴゴゴ).

📖 **Docs & live demos:** https://tazaq.github.io/manga-ui/

📦 **npm:** https://www.npmjs.com/package/vue-manga-ui

## Install

```sh
npm i vue-manga-ui
```

```ts
import { createApp } from 'vue';
import MangaUi from 'vue-manga-ui';
import 'vue-manga-ui/style.css';
import 'vue-manga-ui/font.css'; // optional: M Udar, the kit's own caps face (Latin + Cyrillic, 16 KB)

createApp(App).use(MangaUi).mount('#app'); // <m-button>, <m-toggle> … everywhere
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { MToggle } from 'vue-manga-ui';
const on = ref(false);
</script>

<template>
  <MToggle v-model="on" label="Notifications" name="notify" />
</template>
```

- **Types** target `moduleResolution: "bundler"` (Vite, webpack, Rollup), like most Vue libraries.
- **Zero runtime dependencies** (`vue@^3.5` is a peer). The whole kit is about 27 KB gzipped (JS 23 KB + CSS 4 KB). The optional font adds another 16 KB.
- **Native underneath:** real buttons, inputs and radios — forms, keyboard and screen readers work. `prefers-reduced-motion` turns effects off; state changes stay.
- **Theming:** override `--m-*` CSS variables on `:root`. A dark set switches on with the `dark` class or `data-theme="dark"` on `<html>`, the class VitePress, VueUse `useDark()`, Tailwind and Nuxt already set.
- **Effects API:** `burst`, `puff`, `shards`, `splash`, `slash`, `speedLines`, `ticks`, `wobble`, `sparkle`, `sfx`, `Spring` and the composables are exported for your own elements.

## For agents

Agent-first by design: [`llms.txt`](https://tazaq.github.io/manga-ui/llms.txt), a generated [`meta.json`](https://tazaq.github.io/manga-ui/meta.json), a zero-dependency **MCP server** (`vue-manga-ui-mcp` bin) and a **skill** (`npx skills add TAZAQ/manga-ui`). See [For agents](https://tazaq.github.io/manga-ui/guide/agents). Contributors: start at [`AGENTS.md`](AGENTS.md).

## Development

```sh
npm ci
npm run docs:dev        # docs site with live components
npm run check           # lint + typecheck + unit tests (coverage) + build
npm run test:e2e        # Playwright in Chromium, desktop and phone: real input, axe a11y, reduced motion
npm run test:e2e:docker # in the Playwright image: adds Firefox, WebKit and an iPhone, plus visual snapshots
npm run test:pack       # install the packed tarball into a fresh app, typecheck and build it
npm run --silent bench  # measure the production build in Docker and print JSON
npm run font            # rebuild the M Udar font from scripts/font/glyphs.ts
```

See [performance measurements](benchmarks/README.md) for the scenarios and saved results.

Notes, decisions and known limits are tracked as [issues](https://github.com/TAZAQ/manga-ui/issues) on the [project board](https://github.com/users/TAZAQ/projects/2).

## License

MIT © Vladislav Chesnov. Concept and visual language from [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx) © Justin Finkelman, MIT.
