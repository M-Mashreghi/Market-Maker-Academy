import { expect, test } from '@playwright/test';

/**
 * TASK-8.7.2: a phone with touch only (a Pixel 7 in Chromium and an iPhone 14
 * in WebKit): taps start a seeded run, place a quote, play rounds, end the
 * session and open the debrief, with no sideways scrolling on the way.
 */
test('a phone user plays a session with taps only', async ({ page }) => {
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.goto('/');
  await page.getByRole('link', { name: 'Play free' }).tap();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Play');
  expect(await sideways()).toBeLessThanOrEqual(0);
  await page.goto('/#/play/classic-00010f10ffab');
  await page.getByRole('button', { name: 'Submit quote' }).tap();
  await expect(page.getByText(/Quote placed: buy/)).toBeVisible();
  const clock = page.getByRole('region', { name: 'Session clock' });
  for (let i = 1; i <= 3; i += 1) {
    // Two quick taps on the same button count as one (a double tap must not play two rounds),
    // so a deliberate next round comes after the double-tap interval.
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: 'Play one round' }).tap();
    await expect(clock).toContainText(`0:${i}0 of 2:00`);
  }
  expect(await sideways()).toBeLessThanOrEqual(0);
  await page.getByRole('button', { name: 'End session' }).tap();
  await page.getByRole('button', { name: 'Yes, end it now' }).tap();
  await page.getByRole('link', { name: 'See your debrief' }).tap();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
  expect(await sideways()).toBeLessThanOrEqual(0);
});

// Links inside a sentence are exempt (WCAG 2.5.8 inline exception); everything else must be big enough.
test('touch targets on the desk are at least 24 by 24 CSS pixels', async ({ page }) => {
  await page.goto('/#/play/classic-00010f10ffab');
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main button, main input, main select, main a')]
      .filter((el) => el.offsetParent !== null && !(el.tagName === 'A' && el.closest('p, li, dd, td') !== null && !el.classList.contains('ui-button')))
      .map((el) => ({ name: el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.id, box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 24 || box.height < 24)
      .map(({ name, box }) => `${name} ${Math.round(box.width)}x${Math.round(box.height)}`),
  );
  expect(small).toEqual([]);
});
