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
