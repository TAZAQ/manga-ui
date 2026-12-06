# Manga UI

**Vue 3 UI controls that react like anime.** At rest they are plain. Use one and it squashes and overshoots on springs and throws drawn effects around itself: smoke puffs, impact bursts, crystal shards, slashes, splashes and manga sound-effect lettering (ドン!, カチッ, ズザッ, ポン, ゴゴゴ).

📖 **Docs & live demos:** https://tazaq.github.io/manga-ui/

## The fourteen

| Component | Tag | What happens |
|---|---|---|
| `MButton` | `<m-button>` | Squashes flat, inverts for one frame, a burst goes off behind it, ドン! lands. `done()` puts a check on it. |
| `MToggle` | `<m-toggle>` | The knob smears across, slams into the end and splashes; the track floods. |
| `MSlider` | `<m-slider>` | The thumb stretches and lags on a spring; fast drags roll up cumulus, release throws a crescent. |
| `MCheckbox` | `<m-checkbox>` | Two crescents swing round the box, crystals fly, the tick draws itself, ズザッ. |
| `MRadio` | `<m-radio>` | The dot springs in with a fan of wedges, two puffs and ポン. |
| `MInput` | `<m-input>` | Every key kicks up dust at the caret. |
| `MDate` | `<m-date>` | A native date field (`YYYY-MM-DD`) that opens `MCalendar` for a mouse and the system picker on touch; a picked date lands like a stamp, with a burst and ドン!. |
| `MCalendar` | `<m-calendar>` | A month grid in the reader's locale with full keyboard; the picked day pops, month flips whoosh. |
| `MTabs` | `<m-tabs>` | The raised tab slides, stretching, and lands with wedges and a puff. |
| `MProgress` | `<m-progress>` | A storm cloud rides the edge, pebbles lift, ゴゴゴ; at the end a burst, ドン! and a check. |
| `MRating` | `<m-rating>` | Stars pop in one after another; full marks get a burst. |
| `MToast` | `<m-toast>` | Streaks in as a smear, lands in dust with ズザッ, leaves by shrinking. |
| `MTooltip` | `<m-tooltip>` | The hint springs out like a speech bubble with puffs and カチッ. |
| `MDivider` | `<m-divider>` | A rough ink brush stroke; a label lands like a stamp and the brush sweeps out from it. Label at the start, center or end. |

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
- **Zero runtime dependencies** (`vue@^3.5` is a peer). The whole kit is about 16 KB gzipped (JS 13 KB + CSS 2.5 KB); the optional font is another 16 KB.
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
npm run font            # rebuild the M Udar font from scripts/font/glyphs.ts
```

Notes, decisions and known limits are tracked as [issues](https://github.com/TAZAQ/manga-ui/issues) on the [project board](https://github.com/users/TAZAQ/projects/2).

## License

MIT © Vladislav Chesnov. Concept and visual language from [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx) © Justin Finkelman, MIT.
