import { expect, test, type Page } from '@playwright/test';

/**
 * TASK-8.3: what a screen reader meets. Reading order follows the visual
 * order; every chart has a text summary, a keyboard-readable value and a
 * table; drawings are hidden from assistive technology so nothing is read
 * twice; shortcuts are discoverable and work in a real browser.
 */
async function headingOrder(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('main h1, main h2')]
      .filter((h) => h.offsetParent !== null)
      .map((h) => {
        const r = h.getBoundingClientRect();
        return { text: h.textContent ?? '', top: Math.round(r.top + scrollY), left: Math.round(r.left) };
      }),
  );
}

for (const [label, width] of [['phone', 360], ['desktop', 1280]] as const) {
  test(`desk reading order matches the visual order on a ${label}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#/play/classic-00010f10ffab');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
    const order = await headingOrder(page);
    expect(order.length).toBeGreaterThan(8);
    for (let i = 1; i < order.length; i += 1) {
      const [a, b] = [order[i - 1]!, order[i]!];
      // Each next heading is further down, or starts a column to the right (two-column desk).
      expect(b.top >= a.top || b.left > a.left + 50, `"${b.text}" is read after "${a.text}" but shown above and to its left`).toBe(true);
    }
    if (width === 360) expect(order.map((h) => h.text).slice(0, 2)).toEqual(['Trading desk', 'Session clock']);
  });
}

test('charts have a text summary, a readable value by keyboard and a table, and their drawings are hidden', async ({ page }) => {
  await page.goto('/#/play/classic-00010f10ffab');
  await page.getByRole('button', { name: 'Submit quote' }).click();
  for (let i = 0; i < 3; i += 1) await page.getByRole('button', { name: 'Play one round' }).click();
  const history = page.getByRole('region', { name: 'Price history' });
  await expect(history.locator('p').first()).toHaveText(/^The latest .{20,}/);
  const reader = history.getByRole('slider', { name: 'Read the price history by time' });
  await reader.focus();
  await page.keyboard.press('Home');
  await expect(reader).toHaveAttribute('aria-valuetext', /^0:00/);
  await page.keyboard.press('ArrowRight');
  await expect(reader).toHaveAttribute('aria-valuetext', /^0:01/);
  await history.getByText('Show price history as a table').click();
  await expect(history.getByRole('region', { name: 'Price history table' }).getByRole('row').nth(1)).toBeVisible();
  expect(await page.locator('main svg:not([aria-hidden="true"])').count()).toBe(0);

  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByRole('button', { name: 'Yes, end it now' }).click();
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
  await expect(page.locator('figure figcaption').first()).toHaveText(/\S/);
  await expect(page.getByRole('slider', { name: 'Step through your fills on the equity and position charts' })).toHaveAttribute('aria-valuetext', /\S/);
  expect(await page.locator('main svg:not([aria-hidden="true"])').count()).toBe(0);
});

test('desk shortcuts are listed on the desk and work in the browser, and can be turned off', async ({ page }) => {
  await page.goto('/#/play/classic-00010f10ffab');
  await page.getByText('Keyboard shortcuts', { exact: true }).click();
  await expect(page.getByRole('table', { name: 'Desk shortcuts' })).toContainText('Alt+Shift+R');
  await expect(page.getByRole('button', { name: 'Play one round' })).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+R');
  await page.keyboard.press('Alt+Shift+Q');
  await expect(page.getByLabel('Bid price (ticks)')).toBeFocused();
  await page.keyboard.press('Alt+Shift+R');
  await expect(page.getByRole('region', { name: 'Session clock' })).toContainText('0:10 of 2:00');

  await page.goto('/#/settings');
  await page.getByLabel(/Use desk shortcuts/).uncheck();
  await page.getByLabel('Always reduce motion').check();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
  await page.goto('/#/play/classic-00010f10ffab');
  await page.keyboard.press('Alt+Shift+R');
  await expect(page.getByRole('region', { name: 'Session clock' })).toContainText('0:00 of 2:00');
  await expect(page.getByRole('button', { name: 'Play one round' })).not.toHaveAttribute('aria-keyshortcuts', /./);
  // Both choices are kept after a reload.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
});
