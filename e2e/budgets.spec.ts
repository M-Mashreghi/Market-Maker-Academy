import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

/**
 * Load and responsiveness budgets (TASK-8.5.4, docs/PERFORMANCE.md). The
 * payload check reads the build that this run's web server serves.
 */
const BUDGET = { scriptGzip: 300 * 1024, styleGzip: 24 * 1024, firstLoadGzip: 340 * 1024 };

test('the first load stays inside the payload budget, compressed', async ({ page }) => {
  const assets = join(process.cwd(), 'dist', 'assets');
  const gz = (file: string) => gzipSync(readFileSync(file)).length;
  const files = readdirSync(assets).filter((f) => !f.endsWith('.map'));
  const script = files.filter((f) => f.endsWith('.js')).reduce((n, f) => n + gz(join(assets, f)), 0);
  const style = files.filter((f) => f.endsWith('.css')).reduce((n, f) => n + gz(join(assets, f)), 0);
  const html = gz(join(process.cwd(), 'dist', 'index.html'));
  expect(script).toBeLessThan(BUDGET.scriptGzip);
  expect(style).toBeLessThan(BUDGET.styleGzip);
  expect(script + style + html).toBeLessThan(BUDGET.firstLoadGzip);

  // The page loads only its own files, and no source maps.
  const requested: string[] = [];
  page.on('request', (r) => requested.push(new URL(r.url()).pathname));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn market making by playing');
  expect(requested.filter((p) => p.endsWith('.map'))).toEqual([]);
});

test('a running desk keeps the page responsive: no long blocking task while the clock runs', async ({ page }) => {
  await page.goto('/#/play/storm-00010f10ffab');
  await page.evaluate(() => {
    const w = window as unknown as { longest: number };
    w.longest = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.longest = Math.max(w.longest, e.duration);
    }).observe({ type: 'longtask', buffered: false });
  });
  await page.getByRole('button', { name: 'Submit quote' }).click();
  await page.getByRole('button', { name: 'Start the clock' }).click();
  await page.waitForTimeout(4_000);
  await page.getByRole('button', { name: 'Pause' }).click();
  const longest = await page.evaluate(() => (window as unknown as { longest: number }).longest);
  // Chrome reports tasks over 50 ms; one frame budget miss is tolerated, a frozen page is not.
  expect(longest).toBeLessThan(250);
});
