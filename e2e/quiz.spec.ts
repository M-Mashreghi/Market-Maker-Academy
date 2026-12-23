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

  await expect(page.getByText(/answers are part of the page's code/)).toBeVisible();
  await page.getByRole('button', { name: 'Start quiz' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Question 1 of 7' })).toBeFocused();
  const explanation = 'The order trades 3 at 10,002 and 4 at 10,003.';
  await expect(page.locator('main')).not.toContainText(explanation);

  // 1: single select by keyboard.
  await page.getByRole('radio', { name: 'None' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: '1 unit' })).toBeChecked();
  await page.getByRole('button', { name: 'Next' }).press('Enter');
  // 2: a limit order.
  await page.getByRole('textbox', { name: 'Limit price (ticks)' }).fill('10000');
  await page.getByRole('textbox', { name: 'Quantity (units)' }).fill('3');
  await page.getByRole('button', { name: 'Next' }).click();
  // 3: a market order.
  await page.getByRole('combobox', { name: 'Order type' }).selectOption('place_market');
  await page.getByRole('combobox', { name: 'Side' }).selectOption('sell');
  await page.getByRole('textbox', { name: 'Quantity (units)' }).fill('4');
  await page.getByRole('button', { name: 'Next' }).click();
  // 4: single select.
  await page.getByRole('radio', { name: '1 unit' }).check();
  await page.getByRole('button', { name: 'Next' }).click();
  // 5: a number with an invalid try first.
  const answer = page.getByRole('textbox', { name: 'Your answer (units)' });
  await answer.fill('two');
  await expect(page.getByText('Enter a number, such as 12 or 0.5.')).toBeVisible();
  await answer.fill('2 units');
  await page.getByRole('button', { name: 'Next' }).click();
  // 6 and 7 left unanswered on purpose.
  const nav = page.getByRole('navigation', { name: 'Questions' });
  await expect(nav.getByText('5 of 7 answered')).toBeVisible();

  await page.getByRole('button', { name: 'Submit quiz' }).click();
  await expect(page.getByRole('heading', { name: 'Submit your answers?' })).toBeFocused();
  await expect(page.getByText('2 questions are not answered.')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(explanation);
  await page.getByRole('button', { name: 'Submit answers' }).click();

  await expect(page.getByRole('heading', { name: 'Your result: 5 of 7 points (71%)' })).toBeFocused();
  await expect(page.locator('main')).toContainText(explanation);
  await expect(page.getByText('5 fully right, 0 partly right, 2 not answered.')).toBeVisible();

  await page.getByRole('link', { name: 'All quizzes' }).click();
  await expect(page.getByRole('table', { name: 'Knowledge quizzes' }).getByText('71% (1 attempt)')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('table', { name: 'Knowledge quizzes' }).getByText('71% (1 attempt)')).toBeVisible();
  expect(errors).toEqual([]);
});

/** Timed decision exam: rules, timed desk, early end, replayed score (TASK-5.4). */
test('a learner takes a timed decision exam, ends early and gets a replayed score', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/#/exams');
  await page.getByRole('table', { name: 'Timed decision exams' }).getByRole('link', { name: 'Timed exam: Inventory control' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Timed exam: Inventory control');
  await page.getByRole('button', { name: 'Open the exam desk' }).click();
  await expect(page.getByRole('region', { name: 'Exam time' })).toContainText('Time left: 2:00');
  await expect(page.getByRole('button', { name: 'Play one round' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Start the clock' }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Center on market' }).click();
  await page.getByRole('button', { name: 'Submit quote' }).click();
  await expect(page.getByRole('region', { name: 'Exam time' })).not.toContainText('Time left: 2:00');
  await expect(page.locator('main')).not.toContainText('Your score');

  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByRole('button', { name: 'Yes, end it now' }).click();
  const heading = page.getByRole('heading', { name: /^Your score: [0-9.]+ of 100$/ });
  await expect(heading).toBeFocused();
  await expect(page.getByRole('table', { name: 'How the score is made' }).getByRole('row')).toHaveCount(5);
  await expect(page.locator('main')).toContainText('Computed by replaying your 2 recorded actions on the same market');

  await page.getByRole('link', { name: 'All exams' }).click();
  await expect(page.getByRole('table', { name: 'Timed decision exams' })).toContainText(/[0-9]+ of 100 \(1 attempt\)/);
  expect(errors).toEqual([]);
});
