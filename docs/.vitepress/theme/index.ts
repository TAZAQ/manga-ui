import DefaultTheme from 'vitepress/theme';
import type { Theme } from 'vitepress';
import MangaVfx, * as core from 'manga-vfx-ui';
import MangaLayout from './MangaLayout.vue';
import '../../../font/m-udar.css';
import './jojo.css';

declare global {
  interface Window {
    /** The effects core, for e2e tests and for poking at effects from the console. */
    mangaFx?: typeof core;
  }
}

export default {
  extends: DefaultTheme,
  Layout: MangaLayout,
  enhanceApp({ app }) {
    app.use(MangaVfx);
    if (typeof window !== 'undefined') window.mangaFx = core;
  },
} satisfies Theme;
