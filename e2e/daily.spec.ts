import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test("the daily challenge follows the device's UTC day, and a finished one stays listed after midnight", async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-24T23:58:00Z'));
  await page.goto('/#/daily');
  await expect(page.getByRole('heading', { name: 'Today: 2026-12-24 (UTC)' })).toBeVisible();
  await expect(page.getByText(/2 min left by this device's clock/)).toBeVisible();
  await page.getByRole('link', { name: "Play today's challenge" }).click();
  await expect(page).toHaveURL(/#\/play\/inventory-d202612244548d4$/);
  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByRole('button', { name: 'Yes, end it now' }).click();

  // After midnight UTC the same run is a past challenge, still listed with its day.
  await page.clock.setFixedTime(new Date('2026-12-25T00:05:00Z'));
  await page.goto('/#/daily');
  await expect(page.getByRole('heading', { name: 'Today: 2026-12-25 (UTC)' })).toBeVisible();
  const row = page.getByRole('row', { name: /2026-12-24/ });
  await expect(row).toContainText('Inventory Trap');
  await expect(row.getByRole('link', { name: 'Play again' })).toHaveAttribute('href', '#/play/inventory-d202612244548d4');
  await expect(row.getByRole('link', { name: 'Replay' })).toHaveAttribute('href', '#/replay/inventory-d202612244548d4');
});

for (const timezoneId of ['Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
  test(`at the same instant, a browser in ${timezoneId} gets the same UTC challenge (TASK-7.6.2)`, async ({ browser }) => {
    const context = await browser.newContext({ timezoneId });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date('2026-12-24T00:00:00Z'));
    await page.goto('/#/daily');
    await expect(page.getByRole('heading', { name: 'Today: 2026-12-24 (UTC)' })).toBeVisible();
    await expect(page.getByRole('link', { name: "Play today's challenge" })).toHaveAttribute('href', '#/play/inventory-d202612244548d4');
    await context.close();
  });
}

test('a backup moves progress and runs to a fresh browser with no account (TASK-7.6.6)', async ({ page, browser }) => {
  await page.goto('/#/play/classic-backup00001');
  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByRole('button', { name: 'Yes, end it now' }).click();
  await page.goto('/#/stats');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download a backup' }).click()]);
  const path = await download.path();
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto('/#/stats');
  await other.getByLabel(/Restore from a backup file/).setInputFiles(path);
  await expect(other.getByText(/1 history entry and 1 saved run/)).toBeVisible();
  await other.getByRole('button', { name: 'Yes, restore this backup' }).click();
  await expect(other.getByText('Restored your learning progress, 1 history entry and 1 saved run.')).toBeVisible();
  await other.goto('/#/result/classic-backup00001');
  await expect(other.getByText(/rebuilt from a saved run/)).toBeVisible();
  await fresh.close();
});

test('a challenge link from the daily page opens the same market in a fresh browser, and a changed link is refused', async ({ page, browser }) => {
  await page.clock.setFixedTime(new Date('2026-12-24T12:00:00Z'));
  await page.goto('/#/daily');
  const link = await page.getByLabel('Challenge link for 2026-12-24').inputValue();
  expect(link).toMatch(/#\/challenge\/c1_inventory_1_d202612244548d4_[0-9a-f]{6}$/);

  const other = await browser.newPage();
  await other.goto(link);
  await expect(other.getByRole('heading', { name: 'Inventory Trap' })).toBeVisible();
  await expect(other.getByText(/carries no score, name or progress/)).toBeVisible();
  await other.getByRole('link', { name: 'Play this challenge' }).click();
  await expect(other).toHaveURL(/#\/play\/inventory-d202612244548d4$/);
  await other.goto(link.replace('d202612244548d4', 'd202612244548d5'));
  await expect(other.getByText(/This code was mistyped or changed/)).toBeVisible();
  await other.close();
});

test('a community scenario is reviewed before it can be played', async ({ page }) => {
  await page.goto('/#/scenarios');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download the scenario template' }).click()]);
  const text = await readFile(await download.path(), 'utf8');
  await page.getByLabel(/Scenario file/).setInputFiles({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByRole('heading', { name: 'Review before playing: My Community Market' })).toBeVisible();
  await page.getByRole('button', { name: 'Play this scenario' }).click();
  await expect(page).toHaveURL(/#\/play\/mymarket-[0-9a-f]+$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
});
