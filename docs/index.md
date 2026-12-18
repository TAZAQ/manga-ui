---
layout: home
title: Animated Vue 3 Components
head:
  - - meta
    - name: google-site-verification
      content: "24hPB1NkNzBp9PoZwJfA13PZkNu7AXA6IZrSvXKjIww"
  - - meta
    - name: yandex-verification
      content: "8a5481f05955353f"
hero:
  name: MANGA UI
  text: UI that hits back.
  tagline: Vue 3 controls that squash, overshoot and hit back with drawn smoke, impact bursts, slashes and ドン! lettering. Zero runtime dependencies.
  image:
    src: /hero.svg
    alt: ドン!
  actions:
    - theme: brand
      text: 始めよう · Get started
      link: /guide/getting-started
    - theme: alt
      text: Components
      link: /components/button
    - theme: alt
      text: For agents
      link: /guide/agents
features:
  - icon: 💥
    title: Every confirm is an impact
    details: Springs with real overshoot, a one-frame invert, a burst behind the control, clouds rolling off the corners.
  - icon: 🗡️
    title: Drawn, not tweened
    details: Smoke, crystal shards, slashes, splashes and speed lines drawn in code on one canvas that sleeps when nothing moves.
  - icon: ♿
    title: Native underneath
    details: Real inputs, buttons and radios. Forms, keyboard and screen readers just work. Reduced motion turns effects off.
  - icon: 🤖
    title: Agent-first
    details: llms.txt, a machine-readable API, an MCP server and skills. Your coding agent knows the kit before you do.
---

<div class="m-stage" style="margin-top:56px">
  <ClientOnly><HomeShowcase /></ClientOnly>
</div>

<script setup>
import HomeShowcase from './HomeShowcase.vue';
</script>
