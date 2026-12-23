import { expect, test } from '@playwright/test';

/** Knowledge quiz: complete, confirm, review, and see the saved score (TASK-5.3). */
test('a learner completes a quiz by keyboard, confirms, reviews solutions and sees the saved best', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/exams');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Exams');
  const table = page.getByRole('table', { name: 'Knowledge quizzes' });
  await expect(table.getByRole('row')).toHaveCount(9);
  await table.getByRole('link', { name: 'Level 4: Execution and the order book' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Level 4: Execution and the order book');

  await page.getByRole('button', { name: 'Start quiz' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Question 1 of 5' })).toBeFocused();
  const explanation = 'The order trades 3 at 10,002 and 4 at 10,003.';
  await expect(page.locator('main')).not.toContainText(explanation);

  // 1: single select by keyboard.
  await page.getByRole('radio', { name: 'None' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: '1 unit' })).toBeChecked();
  await page.getByRole('button', { name: 'Next' }).press('Enter');
  // 2: an order.
  await page.getByLabel('Limit price (ticks)').fill('10000');
  await page.getByLabel('Quantity (units)').fill('3');
  await page.getByRole('button', { name: 'Next' }).click();
  // 3: single select.
  await page.getByRole('radio', { name: '1 unit' }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  // 4: a number with an invalid try first.
  const answer = page.getByLabel('Your answer (units)');
  await answer.fill('two');
  await expect(page.getByText('Enter a number, such as 12 or 0.5.')).toBeVisible();
  await answer.fill('2 units');
  await page.getByRole('button', { name: 'Next' }).click();
  // 5 left unanswered on purpose.
  const nav = page.getByRole('navigation', { name: 'Questions' });
  await expect(nav.getByText('4 of 5 answered')).toBeVisible();

  await page.getByRole('button', { name: 'Submit quiz' }).click();
  await expect(page.getByRole('heading', { name: 'Submit your answers?' })).toBeFocused();
  await expect(page.getByText('1 question is not answered.')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(explanation);
  await page.getByRole('button', { name: 'Submit answers' }).click();

  await expect(page.getByRole('heading', { name: 'Your result: 4 of 5 points (80%)' })).toBeFocused();
  await expect(page.locator('main')).toContainText(explanation);
  await expect(page.getByText('4 fully right, 0 partly right, 1 not answered.')).toBeVisible();

  await page.getByRole('link', { name: 'All quizzes' }).click();
  await expect(page.getByRole('table', { name: 'Knowledge quizzes' }).getByText('80% (1 attempt)')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('table', { name: 'Knowledge quizzes' }).getByText('80% (1 attempt)')).toBeVisible();
  expect(errors).toEqual([]);
});
