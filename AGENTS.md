# vue-manga-ui

Vue 3 component kit (`<m-*>`) whose controls react like anime: springs, drawn canvas effects, manga lettering. A from-scratch Vue port inspired by [Sakuga VFX](https://github.com/finktheartist/sakuga-vfx) (MIT, vanilla Web Components). Zero runtime dependencies; `vue` is a peer.

**Gate:** `npm run check` (lint, typecheck, unit + coverage, build) must be green before every commit. E2E: `npm run test:e2e`; the Docker run (`npm run test:e2e:docker`, and CI) adds Firefox, WebKit and an iPhone to Chromium, and visual snapshots (desktop Chromium) only render identically there: `npm run test:e2e:docker` (add `-- --update-snapshots` after an intended visual change).

## Map

- `src/core/` — the engine. `spring.ts`, `clock.ts` (one rAF loop that sleeps when idle), `fx.ts` (canvas layers + effects), `sfx.ts` (lettering), `composables.ts` (`useFrame`, `useSquash`, `useBackLayer`).
- `src/components/M*.vue` — one file per component, registered as `M<Name>` / `<m-name>` by the plugin in `src/index.ts`.
- `docs/` — VitePress site (GitHub Pages). `docs/demos/<slug>-demo.vue` is each component's live demo *and* its example in generated docs, `llms.txt` and MCP.
- `scripts/gen-meta.ts` — the single generator: component source → `docs/components/*.md`, `docs/public/{meta.json,llms.txt,llms-full.txt}`, `dist/meta.json`. Those outputs are gitignored; edit the component, never the output.
- `scripts/font/glyphs.ts` — skeletons of *M Udar*, the kit's caps display face. `npm run font` strokes them into `font/m-udar.{woff,css}` (committed, shipped as `vue-manga-ui/font.css`); `tests/font.test.ts` fails while `font/` is stale.
- `mcp/server.js` — zero-dependency MCP server (stdio) serving `meta.json`; shipped as the `vue-manga-ui-mcp` bin and wired for this repo in `.mcp.json`.
- `release-notes/v<version>.md` — hand-written notes for each release: English, then Russian under a spoiler. The release workflow refuses a tag without one; `/release` walks through it.
- `skills/vue-manga-ui/` — the consumer skill, shipped in the package. `.claude/skills/` — contributor skills (`add-component`, `release`).

## Conventions no config enforces

- A component's `<script setup>` starts with a `/** description */` block: it becomes the docs/llms/MCP description, and `gen-meta` fails without it. Every prop, slot, event and exposed function carries a one-line JSDoc for the same reason.
- A native control sits underneath every component (`<button>`, `<input>`, radios in a `<fieldset>`), so forms, keyboard and screen readers work. Effects are decoration only.
- Time runs on the shared clock: `later()` instead of `setTimeout`, `useFrame(step)` with `step` returning `true` while still moving. A frame callback that always returns `true` keeps the loop awake forever.
- Effects take **page** coordinates (`at(el)`), so they scroll with the page. Read model values you just wrote from a local variable: `defineModel` returns the old value until the parent re-renders.
- Strictest TS (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `strictTemplates`, `fallthroughAttributes`) and `typescript-eslint` strictTypeChecked. Fix types; never silence a rule inline.
- Bug fix ⇒ regression test in the same commit, proven red on the old code.
- Browser support: a CSS or JS feature that is Baseline *Widely available* needs no fallback; a *Newly available* one only behind feature detection (`@supports`, a check in code), and the native control must keep working without it. `npm run test:e2e:docker` proves it in Chromium, Firefox, WebKit and an iPhone.
- Per-instance ids (`aria-describedby`, `aria-labelledby`, tab ↔ panel) come from `useId()`, never written by hand: two instances on one page must not share an id.
- American English in code, comments, docs and commits: color, center, behavior, gray, -ize, labeled.
- Imports inside `src/` are extensionless (they end up in the published `.d.ts`); tests and scripts import with `.ts`.

## Notes and planning

Decisions, limits and ideas live in GitHub issues (label `note` for decisions/limits), all on the project board: https://github.com/users/TAZAQ/projects/2. Read open `note` issues before changing the engine: `gh issue list -R TAZAQ/manga-ui --label note`.
