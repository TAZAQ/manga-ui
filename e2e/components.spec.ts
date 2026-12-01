import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { DOCKER } from '../playwright.config.ts';
import { SLUGS, liveEffects, openComponent } from './helpers.ts';

test.describe('every component page', () => {
  for (const slug of SLUGS) {
    test(`${slug}: renders, no errors, no a11y violations`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      await openComponent(page, slug);
      const a11y = await new AxeBuilder({ page }).include('.m-stage').analyze();
      expect(a11y.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
      expect(errors).toEqual([]);
      // nothing may scroll sideways, even on a phone
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });

    test(`${slug}: looks right at rest @visual`, async ({ page }) => {
      test.skip(!DOCKER, 'visual snapshots run in the Playwright Docker image');
      await openComponent(page, slug);
      await expect(page.locator('.m-stage')).toHaveScreenshot(`${slug}.png`);
    });
  }
});

test.describe('every component page, dark theme', () => {
  test.use({ colorScheme: 'dark' });
  for (const slug of SLUGS) {
    test(`${slug}: dark tokens pass a11y and look right @visual-dark`, async ({ page }, info) => {
      await openComponent(page, slug);
      await expect(page.locator('html')).toHaveClass(/dark/);
      // the kit switched to its dark tokens, not just the docs around it
      expect(await page.locator('.m-control').first().evaluate((el) => getComputedStyle(el).getPropertyValue('--m-card').trim())).toBe('#261b4d');
      const a11y = await new AxeBuilder({ page }).include('.m-stage').analyze();
      expect(a11y.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
      // the committed snapshots are desktop Chromium renders
      if (DOCKER && info.project.name === 'desktop') await expect(page.locator('.m-stage')).toHaveScreenshot(`${slug}-dark.png`);
    });
  }
});

test('button: a click throws an impact on a canvas that ignores the pointer', async ({ page }) => {
  await openComponent(page, 'button');
  await page.getByRole('button', { name: 'Confirm' }).click();
  expect(await liveEffects(page)).toBeGreaterThan(5);
  const fx = page.locator('canvas.m-fx');
  await expect(fx).toHaveAttribute('aria-hidden', 'true');
  await expect(fx).toHaveCSS('pointer-events', 'none');
  // the loop sleeps again once everything has landed
  await expect.poll(() => liveEffects(page), { timeout: 5000 }).toBe(0);
  await expect.poll(() => page.evaluate(() => window.mangaFx?.clock.busy), { timeout: 5000 }).toBe(false);
});

test('toggle: keyboard flips the switch', async ({ page }) => {
  await openComponent(page, 'toggle');
  const sw = page.getByRole('switch', { name: 'Notifications' });
  await sw.focus();
  await page.keyboard.press('Space');
  await expect(sw).toBeChecked();
});

test('slider: arrow keys move the value', async ({ page }) => {
  await openComponent(page, 'slider');
  const s = page.getByRole('slider', { name: 'Volume' });
  await s.focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(s).toHaveValue('32');
  await expect(page.locator('.m-stage output')).toHaveText('32%');
});

test('date: a filled date reaches v-model as YYYY-MM-DD and gets stamped', async ({ page }) => {
  await openComponent(page, 'date');
  const d = page.getByLabel('Deadline');
  await expect(d).toHaveAttribute('type', 'date');
  await d.fill('2027-03-08');
  await expect(page.locator('.m-stage code')).toHaveText('2027-03-08');
  expect(await liveEffects(page)).toBeGreaterThan(0);
  // the native calendar follows the kit's theme
  expect(await d.evaluate((el) => getComputedStyle(el).colorScheme)).toBe('light');
});

test.describe('date picker in the dark theme', () => {
  test.use({ colorScheme: 'dark' });
  test('uses a dark calendar', async ({ page }) => {
    await openComponent(page, 'date');
    expect(await page.getByLabel('Deadline').evaluate((el) => getComputedStyle(el).colorScheme)).toBe('dark');
  });
});

test('tabs: arrow keys move focus and selection', async ({ page }) => {
  await openComponent(page, 'tabs');
  await page.getByRole('tab', { name: 'Home' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Profile' })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Profile' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel')).toHaveText('Profile panel');
});

test('radio and rating: picking works by pointer', async ({ page }) => {
  await openComponent(page, 'radio');
  await page.getByText('Pro', { exact: true }).click();
  await expect(page.getByRole('radio', { name: 'Pro' })).toBeChecked();
  await openComponent(page, 'rating');
  await page.locator('.m-rating .star-wrap').nth(4).click();
  await expect(page.getByRole('radio', { name: '5 of 5' })).toBeChecked();
});

test('tooltip: hover opens, Escape closes', async ({ page }) => {
  await openComponent(page, 'tooltip');
  await page.getByRole('button', { name: 'Help' }).hover();
  await expect(page.getByRole('tooltip')).toBeVisible();
  await page.getByRole('button', { name: 'Help' }).focus();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toBeHidden();
});

test('toast: shows and leaves', async ({ page }) => {
  await openComponent(page, 'toast');
  await page.getByRole('button', { name: 'Show toast' }).click();
  await expect(page.getByRole('status')).toHaveText('Saved!');
  await expect(page.locator('.m-toast .card')).toBeHidden({ timeout: 6000 });
});

test('progress: runs to the end and lands a check', async ({ page }) => {
  await openComponent(page, 'progress');
  await page.getByRole('button', { name: 'Upload' }).click();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100', { timeout: 15_000 });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('controls still work but no effect is drawn', async ({ page }) => {
    await openComponent(page, 'checkbox');
    await page.locator('.m-stage').getByText('Remember me').click();
    await expect(page.getByRole('checkbox', { name: 'Remember me' })).toBeChecked();
    expect(await liveEffects(page)).toBe(0);
  });
});

test('toast: flying in never makes the page scroll sideways', async ({ page }) => {
  await openComponent(page, 'toast');
  await page.evaluate(() => {
    if (window.mangaFx) window.mangaFx.clock.paused = true;
  });
  await page.getByRole('button', { name: 'Show toast' }).click();
  for (let i = 0; i < 40; i++) {
    const wide = await page.evaluate(() => {
      window.mangaFx?.advance(1 / 60);
      return document.documentElement.scrollWidth - document.documentElement.clientWidth;
    });
    expect(wide, `frame ${String(i)}`).toBeLessThanOrEqual(0);
  }
});

test('a control at the right edge does not make the page scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openComponent(page, 'button');
  // push the buttons hard against the right edge of the screen; the back layer reaches 160px past them
  await page.evaluate(() => {
    const stage = document.querySelector<HTMLElement>('.m-stage');
    if (!stage) return;
    stage.style.justifyContent = 'flex-end';
    stage.style.padding = '56px 0';
    stage.style.marginRight = `${String(-(innerWidth - stage.getBoundingClientRect().right))}px`;
    window.dispatchEvent(new Event('resize'));
  });
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
