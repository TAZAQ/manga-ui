# Manga VFX UI

**Vue 3 UI controls that react like anime.** At rest they are plain. Use one and it squashes and overshoots on springs and throws drawn effects around itself: smoke puffs, impact bursts, crystal shards, slashes, splashes and manga sound-effect lettering (ドン!, カチッ, ズザッ, ポン, ゴゴゴ).

📖 **Docs & live demos:** https://tazaq.github.io/manga-vfx-ui-kit/

> **Inspired by [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx)** by Justin Finkelman ([gallery](https://sakuga-vfx.vercel.app/gallery/), MIT). The original is a set of vanilla Web Components; this is a from-scratch Vue 3 + TypeScript re-implementation of the idea with its own engine, `m-*` naming and code-drawn lettering. All credit for the concept and the look goes to the original.

## The eleven

| Component | Tag | What happens |
|---|---|---|
| `MButton` | `<m-button>` | Squashes flat, inverts for one frame, a burst goes off behind it, ドン! lands. `done()` puts a check on it. |
| `MToggle` | `<m-toggle>` | The knob smears across, slams into the end and splashes; the track floods. |
| `MSlider` | `<m-slider>` | The thumb stretches and lags on a spring; fast drags roll up cumulus, release throws a crescent. |
| `MCheckbox` | `<m-checkbox>` | Two crescents swing round the box, crystals fly, the tick draws itself, ズザッ. |
| `MRadio` | `<m-radio>` | The dot springs in with a fan of wedges, two puffs and ポン. |
| `MInput` | `<m-input>` | Every key kicks up dust at the caret. |
| `MTabs` | `<m-tabs>` | The raised tab slides, stretching, and lands with wedges and a puff. |
| `MProgress` | `<m-progress>` | A storm cloud rides the edge, pebbles lift, ゴゴゴ; at the end a burst, ドン! and a check. |
| `MRating` | `<m-rating>` | Stars pop in one after another; full marks get a burst. |
| `MToast` | `<m-toast>` | Streaks in as a smear, lands in dust with ズザッ, leaves by shrinking. |
| `MTooltip` | `<m-tooltip>` | The hint springs out like a speech bubble with puffs and カチッ. |

## Install

Releases are published on GitHub, not npm:

```sh
npm i https://github.com/TAZAQ/manga-vfx-ui-kit/releases/download/v0.1.0/manga-vfx-ui-0.1.0.tgz
# or the latest main:
npm i github:TAZAQ/manga-vfx-ui-kit
```

```ts
import { createApp } from 'vue';
import MangaVfx from 'manga-vfx-ui';
import 'manga-vfx-ui/style.css';
import 'manga-vfx-ui/font.css'; // optional: M Udar, the kit's own caps face (Latin + Cyrillic, 10 KB)

createApp(App).use(MangaVfx).mount('#app'); // <m-button>, <m-toggle> … everywhere
```

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { MToggle } from 'manga-vfx-ui';
const on = ref(false);
</script>

<template>
  <MToggle v-model="on" label="Notifications" name="notify" />
</template>
```

- **Zero runtime dependencies** (`vue@^3.5` is a peer). The whole kit is ~13 KB gzipped.
- **Native underneath:** real buttons, inputs and radios — forms, keyboard and screen readers work. `prefers-reduced-motion` turns effects off; state changes stay.
- **Theming:** override `--m-*` CSS variables on `:root`.
- **Effects API:** `burst`, `puff`, `shards`, `splash`, `slash`, `speedLines`, `ticks`, `wobble`, `sparkle`, `sfx`, `Spring` and the composables are exported for your own elements.

## For agents

Agent-first by design: [`llms.txt`](https://tazaq.github.io/manga-vfx-ui-kit/llms.txt), a generated [`meta.json`](https://tazaq.github.io/manga-vfx-ui-kit/meta.json), a zero-dependency **MCP server** (`manga-vfx-ui-mcp` bin) and a **skill** (`npx skills add TAZAQ/manga-vfx-ui-kit`). See [For agents](https://tazaq.github.io/manga-vfx-ui-kit/guide/agents). Contributors: start at [`AGENTS.md`](AGENTS.md).

## Development

```sh
npm ci
npm run docs:dev        # docs site with live components
npm run check           # lint + typecheck + unit tests (coverage) + build
npm run test:e2e        # Playwright: real input, axe a11y, reduced motion, phone viewport
npm run test:e2e:docker # same in the Playwright image, plus visual snapshots
npm run test:pack       # install the packed tarball into a fresh app, typecheck and build it
```

Notes, decisions and known limits are tracked as [issues](https://github.com/TAZAQ/manga-vfx-ui-kit/issues) on the [project board](https://github.com/users/TAZAQ/projects/2).

## License

MIT © Vladislav Chesnov. Concept and visual language from [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx) © Justin Finkelman, MIT.
