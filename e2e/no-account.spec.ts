import { expect, test } from '@playwright/test';

/**
 * Guest-only access (TASK-2.1.4): the demo path Home -> "Play free" -> Play (mode cards)
 * works for a visitor with no account, even when the browser blocks all
 * storage. Nothing asks for sign-in, sets cookies, writes storage or calls
 * another host.
 */
test('the demo path works without an account and with storage blocked', async ({ page, context }) => {
  await context.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage', 'indexedDB'] as const) {
      Object.defineProperty(window, name, {
        configurable: true,
        get() {
          throw new DOMException('Storage is blocked in this test.', 'SecurityError');
        },
      });
    }
  });
  const errors: string[] = [];
  const external: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (!['127.0.0.1', 'localhost'].includes(url.hostname) && url.protocol !== 'data:') external.push(r.url());
  });

  await page.goto('/');
  await page.getByRole('link', { name: 'Play free' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Play');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(page.getByRole('group', { name: 'Choose a game mode' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Academy' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Academy');

  const text = await page.locator('body').innerText();
  expect(text).not.toMatch(/sign (in|up)|log ?in|create (an )?account|password|e-?mail address|subscribe/i);
  expect(await page.locator('input[type="password"], input[type="email"], form').count()).toBe(0);
  expect(await context.cookies()).toEqual([]);
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});
