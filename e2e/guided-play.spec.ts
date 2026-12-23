import { expect, test } from '@playwright/test';

/** Guided first game (TASK-2.8): keyboard only, no fills, and low vision. */
test('a first game by keyboard alone explains the order and the fill', async ({ page }) => {
  await page.goto('/#/play/classic-00010f10ffab');
  const press = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).focus();
    await page.keyboard.press('Enter');
  };
  const tips = page.getByRole('region', { name: 'Tips for your first game' });
  await expect(tips).toContainText('Step 1 of 4');
  await press('Submit quote');
  await expect(tips).toContainText('reserves $99.99 of your cash');
  await press('Play one round');
  await press('Play one round');
  await expect(tips).toContainText('Your first fill');
  await expect(tips).toContainText('you bought 1 unit at 9999 ticks');
  await press('Show event 3 in the log');
  await expect(page.locator(':focus')).toContainText('You bought 1 unit at 9999 ticks');
  // The guide never blocks the desk: hide it and keep playing.
  await page.getByRole('button', { name: 'Hide tips' }).focus();
  await page.keyboard.press('Escape');
  await expect(tips).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show tips' })).toBeFocused();
  await press('Play one round');
  await expect(page.getByRole('region', { name: 'Session clock' })).toContainText('0:30 of 2:00');
});

test('a session without any order ends with an explanation, not an empty page', async ({ page }) => {
  await page.goto('/#/play/classic-00010f10ffab');
  for (let i = 1; i <= 12; i += 1) {
    await page.getByRole('button', { name: 'Play one round' }).click({ delay: 1 });
    await expect(page.getByRole('region', { name: 'Session clock' })).toContainText(`Round ${i}: no fills. You had no open orders`);
  }
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('region', { name: 'One thing to work on' })).toContainText('because you placed no orders');
  await expect(page.getByText(/^No fills yet/)).toBeVisible();
});

test('low vision: 320px wide with doubled text has no sideways scroll, and forced colors keep the chart', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/#/play/classic-00010f10ffab');
  // Through the style object API: the page's content security policy blocks injected style elements.
  await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
  await page.getByRole('button', { name: 'Submit quote' }).click();
  for (let i = 0; i < 2; i += 1) await page.getByRole('button', { name: 'Play one round' }).press('Enter');
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  const stroke = await page.locator('.chart__line--bid').evaluate((e) => getComputedStyle(e).stroke);
  expect(stroke).not.toBe('none');
  await page.getByRole('button', { name: 'End session' }).press('Enter');
  await page.getByRole('button', { name: 'Yes, end it now' }).press('Enter');
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
  expect(await overflow()).toBeLessThanOrEqual(0);
});
