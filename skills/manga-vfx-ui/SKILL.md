---
name: manga-vfx-ui
description: Build Vue 3 UI with the manga-vfx-ui kit (<m-button>, <m-toggle>, <m-slider>… and anime effects like burst, puff, ドン! lettering). Use when a Vue project depends on manga-vfx-ui, when asked for anime/manga-style controls or impact effects in Vue, or when wiring any m-* component.
---

# manga-vfx-ui

Ready-made Vue 3 controls that squash, overshoot and throw drawn effects. Wire the components in; their motion is the product, so reuse them rather than re-creating their animation.

## Look up the API first

Exact props, `v-model`, events, slots and exposed methods, with a working example per component, come from one of (in order of preference):

1. the `manga-vfx-ui` MCP server: `list_components`, `get_component { name }`, `get_setup`. Register it with `npx -p manga-vfx-ui manga-vfx-ui-mcp` as the stdio command;
2. `node_modules/manga-vfx-ui/dist/meta.json`;
3. https://tazaq.github.io/manga-vfx-ui-kit/llms-full.txt

## Wire it in

1. Install: `npm i github:TAZAQ/manga-vfx-ui-kit` (or a tarball URL from the GitHub releases). Peer: `vue@^3.5`.
2. Import the CSS once: `import 'manga-vfx-ui/style.css'`. Add `import 'manga-vfx-ui/font.css'` for the kit's display face *M Udar* (caps only: lowercase renders as capitals); skip it if the project has its own display font.
3. Register globally (`app.use(MangaVfx)` from the default export, then `<m-button>` in templates) or import named components (`import { MButton } from 'manga-vfx-ui'`), matching how the project already registers components.
4. Bind state with `v-model` and give form fields a `name`; the components wrap native controls, so `<form>` submission, labels and keyboard work unchanged.
5. Template refs: `useTemplateRef<ButtonExpose>('btn')` then `btn.value?.done()` after a successful action; `useTemplateRef<ToastExpose>('toast')` then `toast.value?.show('Saved')`.

Done when: the project typechecks, each component is bound to real state, and success paths call `done()` / `show()` where the design expects feedback.

## Theme

Set `--m-*` variables on `:root` (`--m-acc`, `--m-pri`, `--m-ink`, `--m-card`, `--m-fx-line`…; `get_setup` lists all with defaults). Defaults have zero specificity, so no `!important`. Dark theme: the class `dark` or `data-theme="dark"` on `<html>` (or an ancestor) switches every token to its dark value; match whatever the app already uses for its own dark mode.

## Custom effects

For an element that is not a kit component, use the exported effects at page coordinates:

```ts
import { at, burst, puff, sfx } from 'manga-vfx-ui';
const c = at(el);                       // centre of el in page coordinates
burst(c.x, c.y, { r: 60 });
sfx('don', c.x, c.y - 60, { size: 56 }); // 'don' | 'kachi' | 'zuza' | 'pon' | 'gogo' | 'shu' | any text
```

Effects are skipped under `prefers-reduced-motion`; state changes still happen, so never gate logic on an effect.
