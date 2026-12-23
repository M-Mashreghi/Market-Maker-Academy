import { expect, test, type Page } from '@playwright/test';

/**
 * TASK-8.2.1 and 8.2.3: the whole path from the home page to the debrief and
 * replay with the Tab, Shift+Tab, Enter, Space and typing keys only: no
 * clicks, no programmatic focus. Each stop must show a visible focus
 * indicator, and the quote form must be reached in reading order.
 */
const MAX_TABS = 250;


async function focusedName(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (el === null || el === document.body) return '';
    const labelled = el.getAttribute('aria-label') ?? (el.id ? document.querySelector(`label[for="${el.id}"]`)?.textContent : null);
    return (labelled ?? el.textContent ?? '').trim().replace(/\s+/g, ' ');
  });
}

async function focusVisible(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (el === null) return false;
    const s = getComputedStyle(el);
    return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none';
  });
}

/** Presses Tab until the focused control's name matches; fails if it is never reached. Returns the names passed on the way. */
async function tabTo(page: Page, name: string | RegExp): Promise<string[]> {
  const passed: string[] = [];
  for (let i = 0; i < MAX_TABS; i += 1) {
    await page.keyboard.press('Tab');
    const current = await focusedName(page);
    passed.push(current);
    if (typeof name === 'string' ? current === name : name.test(current)) {
      expect(await focusVisible(page), `focus indicator on "${current}"`).toBe(true);
      return passed;
    }
  }
  throw new Error(`Tab never reached "${String(name)}"; last stops: ${passed.slice(-8).join(' | ')}`);
}

test('keyboard only: home, start a seeded run, quote, end, debrief and replay', async ({ page, browserName }) => {
  // Playwright's WebKit build for Windows does not move focus with Tab at all (focus stays on the
  // page body even from a focused link), so this walk runs in Chromium and Firefox. KNOWN_LIMITATIONS.md.
  test.skip(browserName === 'webkit', 'WebKit on Windows: no Tab focus navigation in the test browser');
  await page.goto('/');
  await tabTo(page, 'Play free');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/play$/);

  await tabTo(page, 'Play a market you know (use a seed)');
  await page.keyboard.press('Enter');
  await tabTo(page, /^Seed/);
  await page.keyboard.type('00010f10ffab');
  await tabTo(page, 'Start Classic with this seed');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/play\/classic-00010f10ffab$/);

  // The quote form is in reading order: bid, then ask, then size, then submit.
  const route = await tabTo(page, 'Bid price (ticks)');
  expect(route.indexOf('Ask price (ticks)')).toBe(-1);
  await page.keyboard.press('Control+A');
  await page.keyboard.type('9999');
  await tabTo(page, 'Ask price (ticks)');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('10001');
  await tabTo(page, 'Size (units)');
  // An invalid size is announced at the field and blocks submission.
  await page.keyboard.press('Control+A');
  await page.keyboard.type('0');
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Size (units)')).toHaveAttribute('aria-invalid', 'true');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Control+A');
  await page.keyboard.type('1');
  await tabTo(page, 'Submit quote');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Quote placed: buy 1 at 9999 ticks and sell 1 at 10001 ticks/)).toBeVisible();

  // Back up the page to the clock with Shift+Tab, end the session and confirm.
  for (let i = 0; i < MAX_TABS && (await focusedName(page)) !== 'End session'; i += 1) await page.keyboard.press('Shift+Tab');
  expect(await focusedName(page)).toBe('End session');
  await page.keyboard.press('Space');
  await tabTo(page, 'Yes, end it now');
  await page.keyboard.press('Enter');
  // The pressed button is gone; the app moves focus to the next step, the debrief link.
  await expect(page.getByRole('link', { name: 'See your debrief' })).toBeFocused();
  expect(await focusVisible(page)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');

  await tabTo(page, 'Watch the replay');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/replay\/classic-00010f10ffab$/);
  await expect(page.getByText(/the result matches the recorded run exactly/)).toBeVisible();
});
