import { expect, test } from '@playwright/test';

// headless Chromium hides scrollbars by default, which would hide this bug
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

test('opening search does not shift the page sideways', async ({ page, isMobile }) => {
  test.skip(isMobile, 'phones use overlay scrollbars');
  await page.goto('components/button');
  // the visible page width: it grows by the scrollbar's width if the scrollbar disappears
  const width = (): Promise<number> => page.evaluate(() => document.documentElement.clientWidth);
  const before = await width();
  expect(before).toBeLessThan(await page.evaluate(() => innerWidth)); // scrollbars really are shown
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
