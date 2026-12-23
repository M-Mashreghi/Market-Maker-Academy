import { expect, test } from '@playwright/test';

/**
 * TASK-8.7.3: a browser set to another language, number format and time zone
 * gets the same English copy, the same US-dollar formatting and the same
 * seeded result. Runs in Chromium, Firefox and WebKit.
 */
test.use({ locale: 'de-DE', timezoneId: 'Pacific/Auckland' });

async function playClassic(page: import('@playwright/test').Page): Promise<string> {
  await page.goto('/#/play/classic-00010f10ffab');
  await page.getByRole('button', { name: 'Submit quote' }).click();
  for (let i = 0; i < 12; i += 1) await page.getByRole('button', { name: 'Play one round' }).click();
  await expect(page.getByRole('region', { name: 'Session clock' })).toContainText('2:00 of 2:00 · Session over');
  return page.getByRole('region', { name: 'Your account' }).innerText();
}

test('German locale and a far time zone: English copy, dollar formatting and an identical seeded result', async ({ page, browser }) => {
  const account = await playClassic(page);
  // Dollars use a point for cents and a leading sign, never "99,98 $".
  expect(account).toMatch(/\$\d[\d,]*\.\d{2}/);
  expect(account).not.toMatch(/\d,\d{2}\s?\$|€/);
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
  await page.getByRole('link', { name: 'Watch the replay' }).click();
  await expect(page.getByText(/the result matches the recorded run exactly/)).toBeVisible();

  // The same seed in an English, UTC browser ends on exactly the same account.
  const plain = await browser.newContext({ locale: 'en-US', timezoneId: 'UTC' });
  const other = await plain.newPage();
  expect(await playClassic(other)).toBe(account);
  await plain.close();

  // The daily challenge is chosen by the UTC date, which the page states.
  await page.goto('/#/daily');
  await expect(page.getByRole('main')).toContainText('UTC');
});
