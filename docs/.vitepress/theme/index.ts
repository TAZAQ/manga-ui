import DefaultTheme from 'vitepress/theme';
import type { Theme } from 'vitepress';
import MangaUi, * as core from 'vue-manga-ui';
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
    app.use(MangaUi);
    if (typeof window !== 'undefined') {
      window.mangaFx = core;
      // The open search keeps the page's scrollbar (jojo.css), so the page stays scrollable underneath. CSS
      // overscroll-behavior on the overlay holds the wheel in Chromium only; Firefox and touch scrolling go
      // through to the page. Stop any scroll gesture over the open search that is not inside its results list.
      const hold = (e: Event): void => {
        const t = e.target;
        if (t instanceof Element && t.closest('.VPLocalSearchBox') && !t.closest('.VPLocalSearchBox .results')) e.preventDefault();
      };
      addEventListener('wheel', hold, { passive: false });
      addEventListener('touchmove', hold, { passive: false });
    }
  },
} satisfies Theme;
