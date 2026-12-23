import { expect, test } from '@playwright/test';

/**
 * Navigation spine (TASK-2.1): every catalog route loads by direct link and
 * through back/forward navigation, the keyboard reaches every primary link,
 * focus moves to the new heading on navigation, and no route overflows a
 * 360px screen.
 */

const PRIMARY = [
  ['Home', '#/', 'Learn market making by playing'],
  ['Play', '#/play', 'Play'],
  ['Academy', '#/learn', 'Academy'],
  ['Scenarios', '#/scenarios', 'Scenarios'],
  ['Exams', '#/exams', 'Exams'],
  ['Daily challenge', '#/daily', 'Daily challenge'],
  ['My progress', '#/stats', 'My progress'],
  ['Settings', '#/settings', 'Settings'],
] as const;

const DEEP = [
  ['#/play/run-1', 'Trading desk'],
  ['#/result/run-1', 'Debrief'],
  ['#/learn/L01', 'Bid, Ask and Midprice'],
  ['#/learn/L1-basics', 'Lesson not found'],
  ['#/exams/E1', 'Exam session'],
  ['#/replay/run-1', 'Replay'],
  ['#/not-a-route', 'Page not found'],
  ['#/play/..%2Fsecret', 'Page not found'],
] as const;

test('every route loads by direct link and reload', async ({ page }) => {
  for (const [hash, heading] of [...PRIMARY.map(([, h, t]) => [h, t] as const), ...DEEP]) {
    await page.goto(`/${hash}`);
    await expect(page.getByRole('heading', { level: 1 }), hash).toHaveText(heading);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 }), `${hash} after reload`).toHaveText(heading);
  }
});

test('back and forward navigation restore each screen', async ({ page }) => {
  await page.goto('/');
  for (const [name, hash, heading] of PRIMARY.slice(1)) {
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${hash.replace(/[#/]/g, '\\$&')}$`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  }
  for (const [, , heading] of [...PRIMARY].reverse().slice(1)) {
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  }
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Play');
  await expect(page).toHaveTitle('Play - Market Maker Academy');
});

test('the keyboard reaches every primary navigation link in order and can follow it', async ({ page, browserName }) => {
  // Playwright's WebKit for Windows never moves focus with Tab (see KNOWN_LIMITATIONS.md); Chromium and Firefox run this.
  test.skip(browserName === 'webkit', 'WebKit on Windows: no Tab focus navigation in the test browser');
  await page.goto('/');
  await page.keyboard.press('Tab'); // skip link
  await page.keyboard.press('Tab'); // brand
  for (const [name] of PRIMARY) {
    await page.keyboard.press('Tab');
    await expect(page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name, exact: true })).toBeFocused();
  }
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter'); // My progress
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My progress');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page.getByRole('link', { name: 'My progress' })).toHaveAttribute('aria-current', 'page');
});

test('no route overflows a 360px-wide screen', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const [, hash] of PRIMARY) {
    await page.goto(`/${hash}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, hash).toBeLessThanOrEqual(0);
    await expect(page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Settings' })).toBeVisible();
  }
});
