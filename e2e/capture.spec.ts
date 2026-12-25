import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * README screenshots (TASK-9.3.5). Captures the real built app, never a mock:
 * `MMA_CAPTURE=1 npx playwright test e2e/capture.spec.ts --project=chromium`
 * writes docs/media/*.png. Skipped in normal test runs. The run is seeded, so
 * the same commit gives the same market and fills.
 */
test.skip(process.env.MMA_CAPTURE !== '1', 'set MMA_CAPTURE=1 to refresh the README screenshots');
test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, colorScheme: 'light' });

const OUT = join(import.meta.dirname, '..', 'docs', 'media');

test('captures the home page, a live desk, the debrief and a lesson', async ({ page }) => {
  test.setTimeout(120_000);
  mkdirSync(OUT, { recursive: true });
  const shot = (name: string) => page.screenshot({ path: join(OUT, `${name}.png`) });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await shot('home');

  await page.goto('/#/play/classic-00010f10ffab');
  await page.getByRole('button', { name: 'Hide tips' }).click();
  await page.getByRole('button', { name: 'Submit quote' }).click();
  for (let i = 0; i < 6; i += 1) await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(page.getByRole('region', { name: 'Session clock' })).toContainText('1:00 of 2:00');
  await page.screenshot({ path: join(OUT, 'desk.png'), fullPage: true, clip: { x: 0, y: 0, width: 1280, height: 1400 } });

  for (let i = 0; i < 6; i += 1) await page.getByRole('button', { name: 'Play one round' }).click();
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
  await shot('debrief');

  await page.goto('/#/learn/L01');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await shot('lesson');
});
