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
});
