import { expect, test } from '@playwright/test';

/** Session clock in a real browser (TASK-2.5): run, pause, single rounds, end. */
test('the clock runs, stands still while paused, steps one round and ends', async ({ page }) => {
  await page.goto('/#/play/classic-00010f10ffab');
  const clock = page.getByRole('region', { name: 'Session clock' });
  await expect(clock).toContainText('0:00 of 2:00');
  await page.getByRole('button', { name: 'Submit quote' }).click();

  await page.getByRole('button', { name: 'Start the clock' }).focus();
  await page.keyboard.press('Enter');
  // The clock runs in real time; a loaded machine may need longer than the default wait.
  await expect(clock).toContainText('0:02 of 2:00', { timeout: 15_000 });
  // Focus stays on the same button, which now pauses.
  await expect(page.getByRole('button', { name: 'Pause' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(clock).toContainText('Paused');
  const paused = await page.getByRole('main').innerText();
  await page.waitForTimeout(1_200);
  expect(await page.getByRole('main').innerText()).toBe(paused);

  await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(clock).toContainText('0:10 of 2:00 · Round 2 of 12');
  await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(clock).toContainText('Round 2: you');

  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByRole('button', { name: 'Yes, end it now' }).click();
  await expect(clock).toContainText('Session over');
  await expect(page.getByRole('button', { name: 'Submit quote' })).toBeDisabled();
});
