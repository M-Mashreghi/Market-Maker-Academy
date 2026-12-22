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

test('lessons 2 to 6 run their labs and lead to a short game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/learn/L03');
  await expect(page.getByRole('group', { name: 'Order trace' }).getByRole('status')).toContainText('an average of 10,002.875 ticks per unit');
  await page.getByRole('link', { name: /^Next/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Expected Value');
  await page.getByRole('button', { name: 'Pays 60 only on a six' }).click();
  await expect(page.getByRole('group', { name: 'Expected value of a die claim' }).getByRole('status')).toContainText('Expected value: 10 ticks.');
  await page.goto('/#/learn/L06');
  await page.getByRole('button', { name: 'Run 120 seconds' }).click();
  await expect(page.getByRole('group', { name: 'Market sandbox' }).getByRole('status')).toContainText('Your trades are worth');
  await page.getByRole('button', { name: /^Play / }).click();
  await expect(page).toHaveURL(/#\/play\/[a-z]+-[0-9a-f]{12}$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
  expect(errors).toEqual([]);
});
