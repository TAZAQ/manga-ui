import type { Page } from '@playwright/test';

export const SLUGS = ['button', 'calendar', 'checkbox', 'date', 'dialog', 'divider', 'input', 'modal', 'progress', 'radio', 'rating', 'slider', 'tabs', 'toast', 'toggle', 'tooltip'] as const;

/** Open a component page and wait until its live demo is mounted. */
export async function openComponent(page: Page, slug: string): Promise<void> {
  await page.goto(`components/${slug}`);
  await page.locator('.m-stage .m-control').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

/** Live effects on every canvas layer. */
export const liveEffects = (page: Page): Promise<number> => page.evaluate(() => window.mangaFx?.liveEffects() ?? -1);
