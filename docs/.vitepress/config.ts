import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type DefaultTheme, type HeadConfig } from 'vitepress';

// written by scripts/gen-meta.ts (npm run docs:gen), so the sidebar always lists every component
const meta = JSON.parse(readFileSync(new URL('../public/meta.json', import.meta.url), 'utf8')) as { site: string; components: { name: string; slug: string }[] };
const site = new URL(meta.site);

/** Components that are mainly a part of another one are listed under it. */
const PARENT: Partial<Record<string, string>> = { MCalendar: 'MDate', MDialog: 'MModal' };

function componentTree(): DefaultTheme.SidebarItem[] {
  const item = (c: { name: string; slug: string }): DefaultTheme.SidebarItem => {
    const kids = meta.components.filter((k) => PARENT[k.name] === c.name).map(item);
    return { text: c.name, link: `/components/${c.slug}`, ...(kids.length > 0 && { items: kids }) };
  };
  return meta.components.filter((c) => !PARENT[c.name]).map(item);
}

export default defineConfig({
  base: site.pathname,
  title: 'Manga UI',
  description: 'Vue 3 controls that react like anime: springs, impact bursts and manga sound-effect lettering.',
  // follows the system until the reader flips the switch in the nav; their choice is remembered
  appearance: true,
  cleanUrls: true,
  sitemap: { hostname: site.href },
  transformPageData(page, { siteConfig }) {
    if (page.relativePath === '404.md') return;
    const url = new URL(page.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, ''), site).href;
    const { title, description } = siteConfig.site;
    // VitePress updates frontmatter tags on client-side navigation too.
    const head = (page.frontmatter['head'] as HeadConfig[] | undefined) ?? [];
    head.push(
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: `${page.title} | ${title}` }],
      ['meta', { property: 'og:description', content: page.description || description }],
    );
    page.frontmatter['head'] = head;
  },
  lastUpdated: true,
  head: [
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: 'Manga UI' }],
    ['meta', { property: 'og:image', content: new URL('og.png', site).href }],
    ['meta', { property: 'og:image:alt', content: 'Manga UI lettering beside a pink and gold manga impact burst' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.googleapis.com' }],
    ['link', { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }],
    ['link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Dela+Gothic+One&display=swap' }],
    ['link', { rel: 'icon', href: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>💥</text></svg>" }],
  ],
  themeConfig: {
    nav: [
      { text: 'Guide', link: '/guide/getting-started' },
      { text: 'Components', link: `/components/${meta.components[0]?.slug ?? 'button'}` },
      { text: 'Effects', link: '/guide/effects' },
      { text: 'For agents', link: '/guide/agents' },
    ],
    sidebar: [
      {
        text: 'Guide',
        items: [
          { text: 'Getting started', link: '/guide/getting-started' },
          { text: 'Theming', link: '/guide/theming' },
          { text: 'The M Udar font', link: '/guide/font' },
          { text: 'Effects engine', link: '/guide/effects' },
          { text: 'For agents (MCP, skills)', link: '/guide/agents' },
        ],
      },
      { text: 'Components', items: componentTree() },
    ],
    socialLinks: [{ icon: 'github', link: 'https://github.com/TAZAQ/manga-ui' }],
    // below 1280px VitePress folds the nav's GitHub icon into a menu; the footer keeps it one tap away
    footer: { message: '<a href="https://github.com/TAZAQ/manga-ui">GitHub</a>' },
    search: { provider: 'local' },
    editLink: { pattern: 'https://github.com/TAZAQ/manga-ui/edit/main/docs/:path' },
  },
  vite: {
    resolve: { alias: { 'vue-manga-ui': fileURLToPath(new URL('../../src/index.ts', import.meta.url)) } },
  },
});
