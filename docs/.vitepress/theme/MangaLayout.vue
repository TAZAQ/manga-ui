<script setup lang="ts">
import DefaultTheme from 'vitepress/theme';
import { useData } from 'vitepress';

const { frontmatter } = useData();
// the menacing glyphs that float at the edges of the hero
const menace = [
  { x: 4, y: 18, s: 1.1, d: 0 },
  { x: 9, y: 46, s: 0.8, d: 0.4 },
  { x: 3, y: 70, s: 1.3, d: 0.9 },
  { x: 88, y: 14, s: 1.2, d: 0.2 },
  { x: 93, y: 40, s: 0.9, d: 0.7 },
  { x: 86, y: 66, s: 1.4, d: 1.1 },
];
</script>

<template>
  <DefaultTheme.Layout>
    <template #home-hero-before>
      <div class="menace" aria-hidden="true">
        <span v-for="(m, i) in menace" :key="i" :style="{ left: `${String(m.x)}%`, top: `${String(m.y)}%`, '--s': m.s, animationDelay: `${String(m.d)}s` }">ゴ</span>
      </div>
    </template>
    <template #doc-after>
      <div v-if="!frontmatter['layout']" class="tbc" aria-hidden="true"><span>つづく</span></div>
    </template>
  </DefaultTheme.Layout>
</template>
