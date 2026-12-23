import { expect, test } from '@playwright/test';

/** Landing page to finished Classic session and back (TASK-2.7.5). */
test('a new guest plays a full Classic session and reads the debrief', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('link', { name: 'Play free' }).click();
  await page.getByText('Play a market you know (use a seed)').click();
  await page.getByLabel('Seed').fill('00010f10ffab');
  await page.getByRole('button', { name: 'Start Classic with this seed' }).click();
  await expect(page).toHaveURL(/#\/play\/classic-00010f10ffab$/);

  const clock = page.getByRole('region', { name: 'Session clock' });
  for (let round = 1; round <= 12; round += 1) {
    await page.getByLabel('Size (units)').fill('2');
    const cancelAll = page.getByRole('button', { name: /^Cancel (all|order)/ });
    while ((await cancelAll.count()) > 0) await cancelAll.last().click();
    const center = page.getByRole('button', { name: 'Center on market' });
    if (await center.isEnabled()) await center.click();
    const submit = page.getByRole('button', { name: 'Submit quote' });
    if (await submit.isEnabled()) await submit.click();
    await page.getByRole('button', { name: 'Play one round' }).click();
    await expect(clock).toContainText(`Round ${round}: `);
  }
  await expect(clock).toContainText('2:00 of 2:00 · Session over');
  const account = page.getByRole('region', { name: 'Your account' });
  const fact = (panel: typeof account, name: string) => panel.locator('dl > div', { has: page.locator('dt', { hasText: new RegExp(`^${name}`) }) }).locator('dd').innerText();
  const pnl = await fact(account, 'Profit or loss');
  const cash = await fact(account, 'Cash');
  const fills = await page.getByRole('region', { name: 'Fill table' }).getByRole('row').count();
  expect(fills).toBeGreaterThan(2);
  const events = await page.getByText(/^ ?Event \d+$/).allInnerTexts();
  const lastEvent = Math.max(...events.map((t) => Number(/\d+/.exec(t)?.[0])));

  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page).toHaveURL(/#\/result\/classic-00010f10ffab$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  const final = page.getByRole('region', { name: 'Final account' });
  expect(await fact(final, 'Profit or loss')).toBe(pnl);
  expect(await fact(final, 'Cash')).toBe(cash);
  await expect(page.getByText(`full session of 2:00, ${fills - 1} fills.`)).toBeVisible();
  await expect(page.getByRole('region', { name: 'Fill table' }).getByRole('row')).toHaveCount(fills);
  await expect(page.getByRole('list', { name: 'Events, newest first' }).getByRole('listitem').first()).toContainText(`Event ${lastEvent}`);

  // Results (TASK-6.5): benchmark rows, event-linked charts and a private-by-default summary.
  await expect(page.getByRole('table', { name: /not added into one score/ }).getByRole('rowheader')).toHaveText(['You', 'No action', 'Fixed-spread bot', 'Inventory-aware bot']);
  const steps = page.getByRole('slider', { name: 'Step through your fills on the equity and position charts' });
  await steps.focus();
  await page.keyboard.press('ArrowRight');
  await expect(steps).toHaveAttribute('aria-valuetext', new RegExp(`^Fill 1 of ${fills - 1}, event \\d+, at `));
  await expect(page.getByLabel('Summary text')).not.toHaveValue(/00010f10ffab/);
  await expect(page.getByLabel('Summary text')).toHaveValue(/Local, unverified personal result/);

  // Replay (TASK-6.1.3): re-simulated, verified, and ending on the same account.
  await page.getByRole('link', { name: 'Watch the replay' }).click();
  await expect(page).toHaveURL(/#\/replay\/classic-00010f10ffab$/);
  await expect(page.getByText(/the result matches the recorded run exactly/)).toBeVisible();
  const scrub = page.getByRole('slider', { name: /Replay time/ });
  await scrub.focus();
  await page.keyboard.press('End');
  await expect(scrub).toHaveAttribute('aria-valuetext', `2:00 of 2:00, ${fills - 1} of ${fills - 1} fills`);
  const atEnd = page.getByRole('region', { name: 'At 2:00' });
  expect(await fact(atEnd, 'Profit or loss')).toBe(pnl);
  expect(await fact(atEnd, 'Cash')).toBe(cash);
  await page.keyboard.press('Home');
  await page.getByRole('button', { name: 'Next fill' }).click();
  await expect(page.getByRole('button', { name: /^Fill 1 at / })).toHaveAttribute('aria-current', 'step');
  await page.getByRole('link', { name: 'Back to the debrief' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');

  await page.getByRole('link', { name: 'Play the same market again' }).click();
  await expect(page).toHaveURL(/#\/play\/classic-00010f10ffab$/);
  await expect(clock).toContainText('0:00 of 2:00');

  await page.goto('/#/result/classic-00010f10ffab');
  await page.reload();
  // The run was saved in the browser, so after a reload the debrief is rebuilt from its record (TASK-6.6).
  await expect(page.getByText(/rebuilt from a saved run by replaying its recorded actions; every digest matched/)).toBeVisible();
  expect(errors).toEqual([]);
});
