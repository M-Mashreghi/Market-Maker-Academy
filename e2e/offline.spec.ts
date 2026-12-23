import { expect, test } from '@playwright/test';

/**
 * TASK-8.4 acceptance: after one successful online visit, the app loads and
 * a built-in scenario plays with the network turned off. Uses the production
 * build served by `vite preview`, so the real generated service worker runs.
 */
test('after one online visit, the app reloads and a built-in scenario plays offline', async ({ page, context, browserName }) => {
  // Playwright's WebKit for Windows fails any reload while emulating offline ("internal error"); see KNOWN_LIMITATIONS.md.
  test.skip(browserName === 'webkit', 'WebKit on Windows: offline reload unsupported in the test browser');
  await page.goto('/');
  await expect(page.getByRole('status').filter({ hasText: 'Ready to work offline' })).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated');

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'You are offline. Everything here still works' })).toBeVisible();
  await page.goto('/#/play/inventory-00010f10ffab');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
  await page.getByRole('button', { name: 'Submit quote' }).click();
  await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(page.getByRole('region', { name: 'Session clock' })).toContainText('0:10 of');
  await page.goto('/#/learn/L05');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Page not found');
  await context.setOffline(false);
});

test('the worker caches only this site and its cache name carries the build version', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated');
  const names = await page.evaluate(async () => caches.keys());
  expect(names).toHaveLength(1);
  expect(names[0]).toMatch(/^mma-[0-9a-f]{16}$/);
  const sw = await (await page.request.get('/sw.js')).text();
  expect(sw).toContain(`const CACHE = "${names[0]}"`);
  const urls = await page.evaluate(async (name) => (await (await caches.open(name)).keys()).map((r) => new URL(r.url).pathname), names[0]!);
  expect(urls).toContain('/');
  expect(urls.some((u) => /^\/assets\/index-.+\.js$/.test(u))).toBe(true);
  expect(urls.every((u) => !u.endsWith('.map'))).toBe(true);
});
