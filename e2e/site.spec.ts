import { expect, test } from '@playwright/test';
import { openComponent, SLUGS } from './helpers.ts';

// headless Chromium hides scrollbars by default, which would hide this bug
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

test('the sitemap and static HTML agree on each public page', async ({ request, page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the build output is shared across browsers');
  const site = 'https://tazaq.github.io/manga-ui/';
  const paths = ['', 'guide/getting-started', 'guide/theming', 'guide/font', 'guide/effects', 'guide/agents', ...SLUGS.map((slug) => `components/${slug}`)];
  const sitemap = await request.get('sitemap.xml');
  expect(sitemap.ok()).toBe(true);
  const urls = await page.evaluate((xml) => [...new DOMParser().parseFromString(xml, 'application/xml').querySelectorAll('loc')].map((loc) => loc.textContent), await sitemap.text());
  expect(urls.sort()).toEqual(paths.map((path) => site + path).sort());
  const descriptions = new Set<string>();
  const titles = new Set<string>();
  for (const path of paths) {
    const response = await request.get(path || './');
    expect(response.ok(), path).toBe(true);
    const tags = await page.evaluate((html) => {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const og = (property: string): string | null | undefined => doc.querySelector(`meta[property="og:${property}"]`)?.getAttribute('content');
      return {
        title: doc.title,
        description: doc.querySelector('meta[name=description]')?.getAttribute('content') ?? '',
        canonical: doc.querySelector('link[rel=canonical]')?.getAttribute('href'),
        og: [og('url'), og('title'), og('description'), og('image')],
      };
    }, await response.text());
    expect(tags.canonical, path).toBe(site + path);
    expect(tags.og, path).toEqual([tags.canonical, tags.title, tags.description, site + 'og.png']);
    expect(tags.description, path).toBeTruthy();
    descriptions.add(tags.description);
    titles.add(tags.title);
  }
  expect(descriptions.size).toBe(paths.length);
  expect(titles.size).toBe(paths.length);
  expect((await request.get('og.png')).headers()['content-type']).toContain('image/png');

  await openComponent(page, 'button');
  await page.locator('.VPSidebar a[href="/manga-ui/components/modal"]').click();
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', site + 'components/modal');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', await page.title());
});

test('modal: only the tall form has a scrollbar, and the page keeps its layout', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones use overlay scrollbars');
  await page.setViewportSize({ width: 1280, height: 650 });
  await openComponent(page, 'modal');
  const gutter = (): Promise<number> => page.evaluate(() => innerWidth - document.documentElement.clientWidth);
  const before = await gutter();
  test.skip(!before, 'overlay scrollbars take no width');
  const layout = (): Promise<number[]> => page.evaluate(() => [document.body.offsetWidth, document.querySelector('.VPNavBar')?.clientWidth ?? 0, scrollY]);
  await page.evaluate(() => {
    scrollTo(0, 120);
  });
  const initial = await layout();
  await page.getByRole('button', { name: 'Big form, confirm on cancel' }).click();
  const form = page.getByRole('dialog', { name: 'Book the night train' });
  await expect(form).toBeVisible();
  expect(await form.evaluate((d) => d.getBoundingClientRect().width - d.clientWidth)).toBeGreaterThan(0);
  expect(await gutter()).toBe(0);
  expect(await layout()).toEqual(initial);
  await form.getByLabel('Full name').fill('Kei');
  await form.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByRole('alertdialog')).toBeHidden();
  expect(await gutter()).toBe(0);
  await page.keyboard.press('Escape');
  await expect(form).toBeHidden();
  expect(await gutter()).toBe(before);
  expect(await layout()).toEqual(initial);
});

test('modal: a short page gains no gutter and stays locked when the window shrinks', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones use overlay scrollbars');
  await openComponent(page, 'modal');
  const width = await page.evaluate(() => innerWidth);
  test.skip(await page.evaluate(() => innerWidth === document.documentElement.clientWidth), 'overlay scrollbars take no width');
  await page.setViewportSize({ width, height: await page.evaluate(() => document.documentElement.scrollHeight + 500) });
  await page.getByRole('button', { name: 'Big form, confirm on cancel' }).click();
  await expect(page.getByRole('dialog', { name: 'Book the night train' })).toBeVisible();
  expect(await page.evaluate(() => document.body.offsetWidth)).toBe(width);
  await page.setViewportSize({ width, height: 650 });
  expect(await page.evaluate(() => document.documentElement.clientWidth)).toBe(width);
});

test('opening search does not shift the page sideways', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones use overlay scrollbars');
  await page.goto('components/button');
  // the visible page width: it grows by the scrollbar's width if the scrollbar disappears
  const width = (): Promise<number> => page.evaluate(() => document.documentElement.clientWidth);
  const before = await width();
  // headless Firefox and WebKit draw overlay scrollbars that take no room: there is nothing to shift
  test.skip(before === (await page.evaluate(() => innerWidth)), 'overlay scrollbars take no width');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.locator('.VPLocalSearchBox')).toBeVisible();
  expect(await width()).toBe(before);
});

test('the page behind open search does not scroll', async ({ page, isMobile }) => {
  test.skip(isMobile, 'wheel input is desktop-only');
  await page.goto('components/button');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.locator('.VPLocalSearchBox')).toBeVisible();
  await page.mouse.move(20, 600);
  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

// opentype.js cannot write kerning and the sanitizer in Chrome/Firefox drops a legacy 'kern' table from CFF fonts:
// only a measurement in a real browser proves the pairs arrive
test('M Udar kerning is applied by the browser', async ({ page }) => {
  await page.goto('guide/font');
  const width = await page.evaluate(async () => {
    const font = 'italic 800 60px "M Udar"';
    await document.fonts.load(font, 'ТА');
    const s = document.createElement('span');
    s.textContent = 'ТАТАТА';
    s.style.font = font;
    document.body.append(s);
    const on = s.getBoundingClientRect().width;
    s.style.fontKerning = 'none';
    const off = s.getBoundingClientRect().width;
    s.remove();
    return { on, off };
  });
  expect(width.on).toBeLessThan(width.off - 20);
});

test.describe('theme', () => {
  test('follows the system while the reader has not chosen', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('guide/font');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.emulateMedia({ colorScheme: 'light' });
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
  });

  test("keeps the reader's choice over the system's", async ({ page, isMobile }) => {
    test.skip(isMobile, 'the switch sits in the collapsed menu on phones');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('guide/font');
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    await page.locator('.VPNavBarAppearance .VPSwitchAppearance').click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.reload();
    await expect(page.locator('html')).toHaveClass(/dark/);
  });
});

test.describe('home hero', () => {
  test.use({ reducedMotion: 'reduce' }); // the menacing glyphs hold still where they are placed

  test('the slanted name is not cut by its gradient', async ({ page }) => {
    await page.goto('');
    const fit = await page.locator('.VPHero .name').evaluate(async (el) => {
      const s = getComputedStyle(el);
      await document.fonts.load(s.font, el.textContent);
      const g = document.createElement('canvas').getContext('2d');
      if (!g) return null;
      g.font = s.font;
      // the gradient is painted inside the box only, so the slanted ink must stay within it, padding included
      const m = g.measureText(el.textContent.trim());
      return { left: m.actualBoundingBoxLeft, right: m.actualBoundingBoxRight - m.width, padLeft: parseFloat(s.paddingLeft), padRight: parseFloat(s.paddingRight) };
    });
    expect(fit).not.toBeNull();
    expect(fit?.padLeft).toBeGreaterThanOrEqual(fit?.left ?? Infinity);
    expect(fit?.padRight).toBeGreaterThanOrEqual(fit?.right ?? Infinity);
  });

  test('the menacing glyphs keep off the title, tagline and buttons', async ({ page }) => {
    await page.goto('');
    const hits = await page.evaluate(() => {
      const boxes = [...document.querySelectorAll('.VPNavBar, .VPHero .name, .VPHero .text, .VPHero .tagline, .VPHero .actions .VPButton')].map((e) => e.getBoundingClientRect());
      const hero = document.querySelector('.VPHero')?.getBoundingClientRect();
      if (!hero) return ['no hero'];
      return [...document.querySelectorAll<HTMLElement>('.menace span')]
        .filter((g) => getComputedStyle(g).display !== 'none')
        .flatMap((g, i) => {
          // only the part the hero does not clip away can cover anything
          const r = g.getBoundingClientRect();
          const a = { left: Math.max(r.left, hero.left), right: Math.min(r.right, hero.right), top: Math.max(r.top, hero.top), bottom: Math.min(r.bottom, hero.bottom) };
          if (a.left >= a.right || a.top >= a.bottom) return [];
          return boxes.filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom).map(() => i);
        });
    });
    expect(hits).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
});

test('the footer links to the repository and nothing else', async ({ page }) => {
  await page.goto('');
  const footer = page.locator('.VPFooter');
  await expect(footer.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', 'https://github.com/TAZAQ/manga-ui');
  await expect(footer).toHaveText('GitHub');
});

test('the sidebar lists MCalendar under MDate', async ({ page, isMobile }) => {
  test.skip(isMobile, 'the sidebar is a drawer on phones');
  await page.goto('components/calendar');
  const parent = page.locator('.VPSidebarItem.level-1', { has: page.getByRole('link', { name: 'MDate', exact: true }) });
  await expect(parent.locator('.VPSidebarItem.level-2').getByRole('link', { name: 'MCalendar' })).toBeVisible();
  await expect(page.locator('.VPSidebarItem.level-1 > .item').getByRole('link', { name: 'MCalendar' })).toHaveCount(0);
});
