import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('a finished run is saved in the browser, survives a reload, exports and imports again', async ({ page }) => {
  await page.goto('/#/play/classic-savedrun0001');
  await page.getByRole('button', { name: 'Submit quote' }).click();
  await page.getByRole('button', { name: 'Play one round' }).click();
  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByRole('button', { name: 'Yes, end it now' }).click();
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');

  // After a reload the in-memory run is gone; the debrief is rebuilt from the saved record.
  await page.reload();
  await expect(page.getByText(/rebuilt from a saved run by replaying its recorded actions; every digest matched/)).toBeVisible();

  await page.goto('/#/stats');
  await expect(page.getByText(/finished runs are saved in this browser \(IndexedDB\)/)).toBeVisible();
  const row = page.getByRole('row', { name: /seed savedrun0001/ });
  await expect(row).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent('download'), row.getByRole('button', { name: 'Download run classic-savedrun0001' }).click()]);
  expect(download.suggestedFilename()).toBe('mma-run-classic-savedrun0001.json');
  const path = await download.path();
  const text = await readFile(path, 'utf8');
  expect(JSON.parse(text)).toMatchObject({ format: 'market-maker-academy-run', formatVersion: '1.1' });

  await page.getByRole('button', { name: 'Delete all saved runs' }).click();
  await page.getByRole('button', { name: 'Yes, delete all saved runs' }).click();
  await expect(page.getByText('No saved runs yet.', { exact: false })).toBeVisible();
  await page.reload();
  await expect(page.getByText('No saved runs yet.', { exact: false })).toBeVisible();

  await page.getByLabel(/Import a run file/).setInputFiles({ name: 'run.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByText(/Imported 1 run after replaying it: every digest matched/)).toBeVisible();
  await page.getByLabel(/Import a run file/).setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from(text.replace('savedrun0001', 'savedrun0002')) });
  await expect(page.getByText(/checksum does not match/)).toBeVisible();
  await page.getByRole('row', { name: /seed savedrun0001/ }).getByRole('link', { name: 'Replay' }).click();
  await expect(page.getByText(/the result matches the recorded run exactly/)).toBeVisible();
});
