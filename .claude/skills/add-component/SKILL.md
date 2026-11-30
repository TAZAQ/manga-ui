---
name: add-component
description: Add a new m-* component to manga-vfx-ui, or rework an existing one's choreography. Use when asked to create, port or redesign a component in this repo.
---

# Add a component

Read `AGENTS.md` (conventions) and the closest existing component first; `MToggle.vue` is the smallest complete example of state + spring + effects.

1. **Native base.** Pick the native element that gives forms, keyboard and accessible names for free. Write down its roles/keys; that list is what the tests in step 5 must cover.
2. **`src/components/M<Name>.vue`.** `<script setup lang="ts">` opening with a `/** description */` block (what it does and what it throws). `defineOptions({ name: 'M<Name>' })`, typed props with one-line JSDoc each, `defineModel` for the value. Motion: `Spring`s stepped in `useFrame` returning `true` only while unsettled, writing CSS variables; effects via `at(el)` + `src/core/fx.ts`; delays via `later()`. Styles scoped, colours only from `--m-*` tokens.
3. **Register.** Add it to the imports, the export list, `components` and `GlobalComponents` in `src/index.ts`.
4. **Demo.** `docs/demos/<slug>-demo.vue`, importing from `'manga-vfx-ui'` exactly as a user would. Run `npm run docs:gen`; it fails until the description and demo exist.
5. **Tests.** In `tests/components.test.ts`: v-model round trip, ARIA/keyboard from step 1, effects spawned (`liveEffects() > 0`), and settled state after `run()`. Add the slug to `SLUGS` in `e2e/helpers.ts` plus one real-input e2e test; regenerate snapshots with `npm run test:e2e:docker -- --update-snapshots` and look at the new PNG.
6. **Look at it.** `npm run docs:dev`, then pause and step the clock in the console (`mangaFx.clock.paused = true; mangaFx.advance(1/60)`) to review the reaction frame by frame. Tune spring stiffness/damping and effect timing until each beat reads: anticipation, impact, settle.

Done when `npm run check` and `npm run test:e2e:docker` are green and the new page renders on the docs site.
