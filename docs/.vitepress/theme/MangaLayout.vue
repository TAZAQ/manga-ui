<script setup lang="ts">
import { computed } from 'vue';
import DefaultTheme from 'vitepress/theme';
import { useData, withBase } from 'vitepress';

const { frontmatter } = useData();
const image = computed(() => (frontmatter.value as { hero?: { image?: { src: string; alt?: string } } }).hero?.image);
// The menacing glyphs gather around the hero image, inside its box: x/y where the image is the right column
// (960px and up), mx/my where it stacks above the title and its box reaches under the nav and the title,
// so there they keep to the sides of its middle. e2e checks they never cover the nav, title, tagline or buttons.
const menace = [
  { x: 2, y: 6, mx: -4, my: 24, s: 1.1, d: 0 },
  { x: 18, y: 40, mx: -16, my: 36, s: 0.8, d: 0.4 },
  { x: 20, y: 74, mx: -2, my: 50, s: 1.3, d: 0.9 },
  { x: 84, y: 8, mx: 84, my: 20, s: 1.2, d: 0.2 },
  { x: 92, y: 42, mx: 96, my: 32, s: 0.9, d: 0.7 },
  { x: 82, y: 74, mx: 86, my: 48, s: 1.4, d: 1.1 },
];
const place = (m: (typeof menace)[number]): Record<string, string> => ({
  '--x': `${String(m.x)}%`,
  '--y': `${String(m.y)}%`,
  '--mx': `${String(m.mx)}%`,
  '--my': `${String(m.my)}%`,
  '--s': String(m.s),
  animationDelay: `${String(m.d)}s`,
});
</script>

<template>
  <DefaultTheme.Layout>
    <template #home-hero-image>
      <div class="menace" aria-hidden="true">
        <span v-for="(m, i) in menace" :key="i" :style="place(m)">ゴ</span>
      </div>
      <img v-if="image" class="image-src" :src="withBase(image.src)" :alt="image.alt ?? ''" />
    </template>
    <template #doc-after>
      <div v-if="!frontmatter['layout']" class="tbc" aria-hidden="true"><span>つづく</span></div>
    </template>
  </DefaultTheme.Layout>
</template>
