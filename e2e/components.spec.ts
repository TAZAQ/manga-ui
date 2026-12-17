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

test('divider: a separator named by its label, drawn once it is on screen', async ({ page }) => {
  await openComponent(page, 'divider');
  const or = page.getByRole('separator', { name: 'or' });
  await expect(or).toBeVisible();
  await expect(page.getByRole('separator', { name: 'Chapter 2' })).toBeVisible();
  // the brush finishes its sweep and the clock goes back to sleep
  await expect.poll(() => or.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--draw')), { timeout: 5000 }).toBe('1');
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

test('calendar: arrows and Page Down move the focus, Enter picks', async ({ page }) => {
  await openComponent(page, 'calendar');
  const month = page.locator('.m-calendar .month');
  const start = await month.textContent();
  await page.locator('.m-calendar .day[tabindex="0"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('.m-stage code')).toHaveText('2026-12-09');
  await expect(page.getByRole('gridcell', { selected: true })).toHaveCount(1);
  await page.keyboard.press('PageDown');
  await expect(month).not.toHaveText(start ?? '');
  await expect(page.locator('.m-calendar .day:focus')).toHaveAttribute('id', /-2027-01-09$/);
});

test.describe('date: the kit calendar with a mouse', () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, 'touch screens keep the system picker');
  });
  test('the button opens it, a pick fills the field and hands focus back', async ({ page }) => {
    await openComponent(page, 'date');
    const opener = page.getByRole('button', { name: 'Choose date' });
    const sheet = page.getByRole('dialog', { name: 'Choose date' });
    await expect(sheet).toBeHidden();
    await opener.click();
    await expect(sheet).toBeVisible();
    await expect(opener).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('.m-calendar .day:focus')).toHaveAttribute('id', /-2026-12-01$/);
    // once landed: below the field, or above when the window has no room below; never over it, never off screen
    await expect.poll(() => page.evaluate(() => window.mangaFx?.clock.busy), { timeout: 5000 }).toBe(false);
    const [f, c] = await Promise.all([page.getByLabel('Deadline').boundingBox(), page.locator('.m-calendar').boundingBox()]);
    const view = page.viewportSize();
    if (!f || !c || !view) throw new Error('no boxes');
    expect(c.y >= f.y + f.height || c.y + c.height <= f.y).toBe(true);
    expect(c.x >= 0 && c.y >= 0 && c.x + c.width <= view.width && c.y + c.height <= view.height).toBe(true);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await expect(sheet).toBeHidden();
    await expect(page.getByLabel('Deadline')).toHaveValue('2026-12-02');
    await expect(page.locator('.m-stage code')).toHaveText('2026-12-02');
    await expect(opener).toBeFocused();
    expect(await liveEffects(page)).toBeGreaterThan(0);
  });
  test('Escape and a click outside close it; Alt+Down on the field opens it', async ({ page }) => {
    await openComponent(page, 'date');
    const opener = page.getByRole('button', { name: 'Choose date' });
    const sheet = page.getByRole('dialog', { name: 'Choose date' });
    await opener.click();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
    await page.getByLabel('Deadline').focus();
    await page.keyboard.press('Alt+ArrowDown');
    await expect(sheet).toBeVisible();
    await page.mouse.click(5, 300);
    await expect(sheet).toBeHidden();
    await expect(page.getByLabel('Deadline')).toHaveValue('2026-12-01');
  });
  test('Space in the field opens the kit calendar, never the browser’s own', async ({ page }) => {
    await openComponent(page, 'date');
    // the browser's picker takes the focus away from the page, so the page never sees that key go up
    await page.evaluate(() => {
      const w = window as unknown as { ups: number };
      w.ups = 0;
      addEventListener('keyup', () => w.ups++, true);
    });
    await page.getByLabel('Deadline').focus();
    await page.keyboard.press('Space');
    await expect(page.getByRole('dialog', { name: 'Choose date' })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { ups: number }).ups)).toBe(1);
    await expect(page.locator('.m-calendar .day:focus')).toHaveAttribute('id', /-2026-12-01$/);
  });
  test('Tab out of the open calendar closes it', async ({ page }) => {
    await openComponent(page, 'date');
    const sheet = page.getByRole('dialog', { name: 'Choose date' });
    await page.getByRole('button', { name: 'Choose date' }).click();
    await expect(sheet).toBeVisible();
    // the active day is the sheet's last stop: one Tab leaves it
    await page.keyboard.press('Tab');
    await expect(sheet).toBeHidden();
    await expect(page.getByLabel('Deadline')).toHaveValue('2026-12-01');
  });
  test('the button covers the browser’s own calendar icon', async ({ page }) => {
    await openComponent(page, 'date');
    const box = await page.getByLabel('Deadline').boundingBox();
    if (!box) throw new Error('no field');
    // browsers draw their icon at the end of the field's content box (Firefox's cannot be hidden with CSS)
    for (const dx of [20, 28, 36]) {
      const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x ?? 0, y ?? 0)?.closest('button')?.ariaLabel, [box.x + box.width - dx, box.y + box.height / 2]);
      expect(hit, `${String(dx)}px from the right`).toBe('Choose date');
    }
  });
});

test('date: touch screens get the system picker, not the kit calendar', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'touch only');
  await openComponent(page, 'date');
  await expect(page.getByRole('button', { name: 'Choose date' })).toBeHidden();
  await expect(page.getByLabel('Deadline')).toBeVisible();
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

test('toast: shown while a modal dialog is open, it is seen over the modal', async ({ page }) => {
  await openComponent(page, 'toast');
  const button = page.getByRole('button', { name: 'Show toast' });
  // any modal dialog on the page; the button under it is inert, so press it from script
  await page.evaluate(() => {
    const d = document.createElement('dialog');
    d.style.cssText = 'width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:#000';
    document.body.append(d);
    d.showModal();
  });
  await button.evaluate((b) => {
    (b as HTMLButtonElement).click();
  });
  await expect(page.getByRole('status')).toHaveText('Saved!');
  const card = page.locator('.card').filter({ hasText: 'Saved!' });
  // settled in place: the topmost thing at its center is the card, not the dialog over it
  const onTop = (): Promise<boolean> =>
    card.evaluate((c) => {
      const r = c.getBoundingClientRect();
      return c.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
  await expect.poll(onTop).toBe(true);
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
  test('a divider is drawn at once, with no sweep', async ({ page }) => {
    await openComponent(page, 'divider');
    const seps = page.locator('.m-stage').getByRole('separator');
    await expect(seps).toHaveCount(4);
    for (const sep of await seps.all()) expect(await sep.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--draw'))).toBe('1');
    expect(await page.evaluate(() => window.mangaFx?.clock.busy)).toBe(false);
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
  // the back layers refit on resize: wait for that, not for a fixed time
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('modal: cuts in over the page without moving it, holds the scroll, and gives the focus back', async ({ page, isMobile }) => {
  await openComponent(page, 'modal');
  const layout = (): Promise<number[]> =>
    page.evaluate(() => {
      const r = (s: string): number[] => {
        const b = document.querySelector(s)?.getBoundingClientRect();
        return b ? [b.left, b.width] : [];
      };
      return [document.documentElement.clientWidth, document.documentElement.scrollWidth, ...r('.VPNavBar'), ...r('.m-stage')];
    });
  await page.evaluate(() => {
    scrollTo(0, 120);
  });
  const before = await layout();
  const y = await page.evaluate(() => scrollY);
  const opener = page.getByRole('button', { name: 'Open modal' });
  await opener.click();
  const dlg = page.getByRole('dialog', { name: 'Next episode' });
  await expect(dlg).toBeVisible();
  expect(await layout()).toEqual(before);
  const a11y = await new AxeBuilder({ page }).include('dialog[open]').analyze();
  expect(a11y.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  // effects of the buttons inside draw over the dialog, not under it
  await expect(page.locator('canvas.m-fx')).toHaveJSProperty('popover', 'manual');
  expect(await page.locator('canvas.m-fx').evaluate((c) => c.matches(':popover-open'))).toBe(true);
  // the backdrop does nothing, the page does not scroll under it
  await page.mouse.click(10, 10);
  if (!isMobile) await page.mouse.wheel(0, 600);
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(300);
  await expect(dlg).toBeVisible();
  expect(await page.evaluate(() => scrollY)).toBe(y);
  await page.keyboard.press('Escape');
  await expect(dlg).toBeHidden();
  await expect(opener).toBeFocused();
  expect(await layout()).toEqual(before);
});

test('dialog: a prompt checks its field on Enter and answers with the value', async ({ page, browserName }) => {
  await openComponent(page, 'dialog');
  await page.getByRole('button', { name: 'Rename' }).click();
  const dlg = page.getByRole('alertdialog', { name: 'Rename chapter' });
  const field = dlg.getByLabel('Chapter title');
  await expect(field).toBeFocused();
  // axe crashes Playwright's Firefox on this page (the page itself runs fine there); the other engines check it
  if (browserName !== 'firefox') {
    const a11y = await new AxeBuilder({ page }).include('dialog[open]').analyze();
    expect(a11y.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  }
  await field.fill('ab');
  await field.press('Enter');
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription('At least 3 characters.');
  await field.fill('Night run');
  await field.press('Enter');
  await expect(dlg).toBeHidden();
  await expect(page.locator('.m-stage output')).toHaveText('{"confirmed":true,"canceled":false,"closed":false,"value":"Night run"}');
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: 'Keep it' })).toBeFocused();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('.m-stage output')).toHaveText('{"confirmed":false,"canceled":true,"closed":true}');
});

test('modal: a band taller than a small phone scrolls as a whole, title clear of the form', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openComponent(page, 'modal');
  await page.getByRole('button', { name: 'Big form, confirm on cancel' }).click();
  const dlg = page.getByRole('dialog', { name: 'Book the night train' });
  await expect(dlg).toBeVisible();
  const box = await dlg.evaluate((d) => {
    const title = d.querySelector('h2')?.getBoundingClientRect();
    const r = d.querySelector('.body')?.getBoundingClientRect();
    return { titleBottom: title?.bottom ?? 0, bodyTop: r?.top ?? 0, scrolls: d.scrollHeight > d.clientHeight, wide: d.scrollWidth > d.clientWidth };
  });
  expect(box.titleBottom).toBeLessThanOrEqual(box.bodyTop);
  expect(box.scrolls).toBe(true);
  expect(box.wide).toBe(false);
  // its end is reachable: the last button scrolls into view and works
  await dlg.getByText('I accept').click();
  await dlg.getByRole('button', { name: 'Cancel' }).click();
  await expect(dlg).toBeHidden();
});

test('modal: a pressed button inside is not clipped, and its back layer does not make the dialog scroll', async ({ page, isMobile }) => {
  await openComponent(page, 'modal');
  await page.getByRole('button', { name: 'Open modal' }).click();
  const dlg = page.getByRole('dialog', { name: 'Next episode' });
  await expect(dlg).toBeVisible();
  // the burst behind the button has room: its canvas was not cut to nothing while the band slid in
  const board = dlg.getByRole('button', { name: 'Board' });
  const back = await dlg.locator('canvas.m-back').evaluate((c) => c.getBoundingClientRect().width);
  expect(back).toBeGreaterThan((await board.boundingBox())?.width ?? Infinity);
  const overflow = (): Promise<number[]> => dlg.evaluate((d) => [d.scrollWidth - d.clientWidth, d.scrollHeight - d.clientHeight, d.scrollLeft, d.scrollTop]);
  // nothing between the button and the dialog clips: a pressed, widened button stays whole
  expect(await board.evaluate((el) => {
    for (let e = el.parentElement; e && e.tagName !== 'DIALOG'; e = e.parentElement) if (/hidden|auto|scroll/.test(getComputedStyle(e).overflowX + getComputedStyle(e).overflowY)) return e.className;
    return '';
  })).toBe('');
  expect(await overflow()).toEqual([0, 0, 0, 0]);
  if (!isMobile) {
    // press on the button and drag away: the browser would autoscroll a scrollable body
    const b = await board.boundingBox();
    if (!b) throw new Error('no Board button');
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width + 260, b.y + b.height + 200, { steps: 12 });
    await page.waitForTimeout(400);
    await page.mouse.up();
    expect(await overflow()).toEqual([0, 0, 0, 0]);
  }
});

test('modal: a dialog opened from a modal stacks on top, closes alone and hands the focus back', async ({ page }) => {
  await openComponent(page, 'modal');
  const opener = page.getByRole('button', { name: 'Big form, confirm on cancel' });
  await opener.click();
  const form = page.getByRole('dialog', { name: 'Book the night train' });
  await form.getByLabel('Full name').fill('Kei');
  const cancel = form.getByRole('button', { name: 'Cancel' });
  await cancel.click();
  const ask = page.getByRole('alertdialog', { name: 'Drop the booking?' });
  await expect(ask).toBeVisible();
  await expect(ask.getByRole('button', { name: 'Keep editing' })).toBeFocused();
  // the one underneath is inert: its fields cannot be reached
  await page.keyboard.press('Tab');
  await expect(form.getByLabel('Full name')).not.toBeFocused();
  // Escape closes the top one only
  await page.keyboard.press('Escape');
  await expect(ask).toBeHidden();
  await expect(form).toBeVisible();
  await expect(cancel).toBeFocused();
  await expect(form.getByLabel('Full name')).toHaveValue('Kei');

  await cancel.click();
  await page.getByRole('alertdialog', { name: 'Drop the booking?' }).getByRole('button', { name: 'Drop it' }).click();
  await expect(form).toBeHidden();
  await expect(opener).toBeFocused();
});
