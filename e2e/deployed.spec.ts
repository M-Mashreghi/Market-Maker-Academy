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
  page.on('requestfailed', (r) => failures.push(`failed ${r.url()}`));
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
