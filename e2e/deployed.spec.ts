import { expect, test, type Page } from '@playwright/test';

/**
 * Smoke test of a deployed site (TASK-9.2.3). Runs only when MMA_SITE_URL
 * names the site's root, for example
 * `MMA_SITE_URL=https://<owner>.github.io/Market-Maker-Academy/`. The Pages
 * workflow runs it twice: against the exact artifact it is about to upload
 * (served under the repository path), and against the live URL after deploy.
 */
const SITE = process.env.MMA_SITE_URL ?? '';
test.skip(SITE === '', 'set MMA_SITE_URL to the deployed root to run');
const root = SITE.endsWith('/') ? SITE : `${SITE}/`;

const ROUTES: ReadonlyArray<readonly [string, string]> = [
  ['', 'Learn market making by playing'],
  ['#/play', 'Play'],
  ['#/learn', 'Academy'],
  ['#/learn/L05', 'Conditional Probability'],
  ['#/scenarios', 'Scenarios'],
  ['#/exams', 'Exams'],
  ['#/daily', 'Daily challenge'],
  ['#/stats', 'My progress'],
  ['#/settings', 'Settings'],
  ['#/play/classic-00010f10ffab', 'Trading desk'],
  ['#/nowhere', 'Page not found'],
];

function watch(page: Page): string[] {
  const failures: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`);
  });
  // A request cut off by the next navigation (Firefox reports the favicon this way) is not a missing file; a missing
  // file still shows up above as a 4xx or 5xx response.
  page.on('requestfailed', (r) => {
    if (!/ABORTED|NS_BINDING_ABORTED|cancelled/i.test(r.failure()?.errorText ?? '')) failures.push(`failed ${r.url()} (${r.failure()?.errorText ?? ''})`);
  });
  page.on('pageerror', (e) => failures.push(`error ${e.message}`));
  return failures;
}

test('every route loads by deep link and by reload, with every asset found and no server behind it', async ({ page }) => {
  test.setTimeout(120_000);
  const failures = watch(page);
  for (const [hash, heading] of ROUTES) {
    await page.goto(`${root}${hash}`);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(heading);
  }
  expect(failures).toEqual([]);
});

test('the deployed page plays a round, carries its security policy and its own versioned offline copy', async ({ page, request }) => {
  const failures = watch(page);
  await page.goto(`${root}#/play/classic-00010f10ffab`);
  await page.getByRole('button', { name: 'Submit quote' }).click();
  await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(page.getByRole('region', { name: 'Session clock' })).toContainText('0:10 of 2:00');
  expect(await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')).toContain("script-src 'self'");

  // The service worker's precache lists exactly the files this page loads, under one versioned cache.
  const sw = await (await request.get(`${root}sw.js`)).text();
  expect(sw).toMatch(/const CACHE = "mma-[0-9a-f]{16}"/);
  const html = await (await request.get(root)).text();
  for (const asset of html.match(/assets\/[^"']+\.(js|css)/g) ?? []) expect(sw).toContain(asset);
  expect((await request.get(`${root}manifest.webmanifest`)).ok()).toBe(true);
  expect(failures).toEqual([]);
});

/** TASK-9.5.4 on the deployed site: English only, a keyboard-only basic path, and offline re-entry. */
const FOREIGN = /[^\t\n\r\u0020-\u007e\u00b7\u00d7\u2013\u2014\u2018\u2019\u201c\u201d\u2026\u2190-\u21ff\u2212\u2713\u25b2\u25bc]/u;

test('every route shows English text only', async ({ page }) => {
  test.setTimeout(120_000);
  for (const [hash] of ROUTES) {
    await page.goto(`${root}${hash}`);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const text = await page.evaluate(() => document.body.innerText);
    expect(text.match(FOREIGN)?.[0], hash).toBeUndefined();
  }
});

test('a keyboard alone reaches the desk, places a quote and plays a round', async ({ page, browserName }) => {
  // Playwright's WebKit does not move focus with Tab (KNOWN_LIMITATIONS.md).
  test.skip(browserName === 'webkit', 'WebKit test browser: Tab does not move focus');
  const tabTo = async (name: string, key = 'Tab') => {
    for (let i = 0; i < 80; i += 1) {
      await page.keyboard.press(key);
      const focused = await page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');
      if (focused === name) return;
    }
    throw new Error(`Tab never reached "${name}"`);
  };
  await page.goto(root);
  await tabTo('Play free');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Play');
  await page.goto(`${root}#/play/classic-00010f10ffab`);
  await tabTo('Submit quote');
  await page.keyboard.press('Enter');
  // The session clock sits above the quote form, so go back up.
  await tabTo('Play one round', 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Session clock' })).toContainText('0:10 of 2:00');
});

test('after one online visit the site reloads and plays offline', async ({ page, context, browserName }) => {
  test.skip(browserName === 'webkit', 'WebKit on Windows: offline reload unsupported in the test browser');
  await page.goto(root);
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated', undefined, { timeout: 30_000 });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: 'You are offline. Everything here still works' })).toBeVisible();
  await page.goto(`${root}#/play/inventory-00010f10ffab`);
  await page.getByRole('button', { name: 'Submit quote' }).click();
  await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(page.getByRole('region', { name: 'Session clock' })).toContainText('0:10 of');
  await context.setOffline(false);
});
