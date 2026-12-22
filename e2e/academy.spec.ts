import { expect, test } from '@playwright/test';

/** Academy to lesson to practice game (TASK-3.1). */
test('a reader opens a lesson, uses its lab and glossary, and starts the practice game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/learn');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Academy');
  await page.getByRole('link', { name: 'Bid, Ask and Midprice' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bid, Ask and Midprice');

  const lab = page.getByRole('group', { name: 'Spread calculator' });
  await lab.getByLabel('Ask (ticks)').fill('10004');
  await expect(lab.getByRole('status')).toContainText('Spread: 9 ticks');

  const term = page.getByRole('button', { name: 'spread', exact: true }).first();
  await term.press('Enter');
  await expect(term).toHaveAttribute('aria-expanded', 'true');

  await page.getByRole('heading', { name: 'Practice' }).scrollIntoViewIfNeeded();
  await expect(page.getByText(/sections read$/)).not.toHaveText(/^0 of/);

  await page.getByRole('button', { name: 'Play Classic' }).click();
  await expect(page).toHaveURL(/#\/play\/classic-[0-9a-f]{12}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
  expect(errors).toEqual([]);
});
