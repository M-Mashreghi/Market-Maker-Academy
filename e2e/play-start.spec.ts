import { expect, test } from '@playwright/test';

/**
 * Mode selection round trip (TASK-2.2): Home -> Play free -> choose a mode by
 * keyboard -> read its rules -> Start -> round 1 of a seeded run, without any
 * account. Reloading the run link rebuilds the same run.
 */
test('choosing a mode starts a seeded run that survives reload', async ({ page, browserName }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Play free' }).click();
  await page.getByRole('radio', { name: /^Classic/ }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: /^Tight or Wide\?/ })).toBeChecked();
  if (browserName === 'webkit') {
    // These are native radio buttons; WebKit stops at the ends of the group instead of wrapping.
    await page.getByRole('radio', { name: /^Volatility Storm/ }).check();
  } else {
    // Arrow keys wrap around the group: up from the first mode reaches the last one, then the one before it.
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(page.getByRole('radio', { name: /^Multi-Regime Tournament/ })).toBeChecked();
    await page.keyboard.press('ArrowUp');
  }
  await expect(page.getByRole('radio', { name: /^Volatility Storm/ })).toBeChecked();
  await expect(page.getByRole('region', { name: 'Volatility Storm: rules' })).toContainText('90 seconds of simulated market time');
  await page.getByRole('button', { name: 'Start Volatility Storm' }).click();

  await expect(page).toHaveURL(/#\/play\/storm-[0-9a-f]{12}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
  await expect(page.getByText('Volatility Storm: round 1 is ready.')).toBeVisible();
  const record = page.getByRole('region', { name: 'Run record' });
  await expect(record).toContainText('S09, version 2');
  const seed = page.url().split('-').pop() ?? '';
  await expect(record).toContainText(seed);
  const before = await page.getByRole('main').innerText();

  await page.reload();
  await expect(page.getByText('Volatility Storm: round 1 is ready.')).toBeVisible();
  expect(await page.getByRole('main').innerText()).toBe(before);

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Play');
});

test('two starts get different seeds', async ({ page }) => {
  await page.goto('/#/play');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await expect(page).toHaveURL(/#\/play\/classic-[0-9a-f]{12}$/);
  const first = page.url();
  await page.goto('/#/play');
  await page.getByRole('button', { name: 'Start Classic' }).click();
  await expect(page).toHaveURL(/#\/play\/classic-[0-9a-f]{12}$/);
  expect(page.url()).not.toBe(first);
});
