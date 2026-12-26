import { expect, test } from '@playwright/test';

test.skip(process.env.MMA_CAPTURE !== '1', 'set MMA_CAPTURE=1 to record the demo video');
test.use({ video: { mode: 'on', size: { width: 1000, height: 700 } }, viewport: { width: 1000, height: 700 }, colorScheme: 'light' });

/**
 * The README demo video (TASK-9.6.2, docs/DEMO_CAPTURE.md): one honest loop on a pinned seed, quote, fill,
 * debrief, recorded from the real build. `MMA_CAPTURE=1` writes test-results/.../video.webm; the GIF is
 * made from it with ffmpeg (command in DEMO_CAPTURE.md). Pauses are only for the viewer.
 */
test('quote, fill and debrief on Classic seed 00010f10ffab', async ({ page }) => {
  test.setTimeout(120_000);
  const hold = (ms: number) => page.waitForTimeout(ms);
  await page.goto('/#/play/classic-00010f10ffab');
  await page.getByRole('button', { name: 'Hide tips' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
  await hold(1200);
  const quote = page.getByRole('heading', { level: 2, name: 'Your quote' });
  await quote.scrollIntoViewIfNeeded();
  await page.getByLabel('Bid price (ticks)').fill('9998');
  await hold(500);
  await page.getByLabel('Ask price (ticks)').fill('10002');
  await hold(500);
  await page.getByRole('button', { name: 'Submit quote' }).click();
  await page.getByRole('heading', { level: 2, name: 'Market depth' }).scrollIntoViewIfNeeded();
  await hold(1500);
  for (let i = 0; i < 4; i += 1) {
    await page.getByRole('button', { name: 'Play one round' }).click();
    await page.getByRole('heading', { level: 2, name: 'Market depth' }).scrollIntoViewIfNeeded();
    await hold(900);
  }
  await page.getByRole('heading', { level: 2, name: 'Your account' }).scrollIntoViewIfNeeded();
  await hold(1500);
  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByRole('button', { name: 'Yes, end it now' }).click();
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
  await hold(3000);
});
