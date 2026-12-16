import { expect, test } from '@playwright/test';

/**
 * Quote editor on a phone-sized touch screen (TASK-2.3.4): every control is at
 * least 44 by 44 CSS pixels, taps work, nothing overflows 360px, and the
 * keyboard can still step prices.
 */
test.describe('quote editor on touch', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('controls are large enough to tap and work by touch', async ({ page }) => {
    await page.goto('/#/play/classic-00010f10ffab');
    const editor = page.getByRole('region', { name: 'Your quote' });
    await expect(editor).toBeVisible();
    for (const control of await editor.locator('input, button').all()) {
      const box = await control.boundingBox();
      expect(box, await control.evaluate((e) => e.outerHTML.slice(0, 80))).not.toBeNull();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);

    const bid = page.getByLabel('Bid price (ticks)');
    const ask = page.getByLabel('Ask price (ticks)');
    await page.getByRole('button', { name: 'Widen spread' }).tap();
    await expect(bid).toHaveValue('9998');
    await expect(ask).toHaveValue('10002');
    await page.getByRole('button', { name: 'Shift up 1 tick' }).tap();
    await expect(bid).toHaveValue('9999');
    await expect(ask).toHaveValue('10003');
    await expect(page.getByRole('region', { name: 'Quote check' })).toContainText('Your spread4 ticks');
  });

  test('typing a decimal price is blocked visibly', async ({ page }) => {
    await page.goto('/#/play/classic-00010f10ffab');
    const bid = page.getByLabel('Bid price (ticks)');
    await bid.fill('9999.5');
    await bid.blur();
    await expect(bid).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Bid: Prices are whole ticks: remove the decimal part.')).toBeVisible();
    await bid.fill('9998');
    await bid.press('ArrowUp');
    await expect(bid).toHaveValue('9999');
    await expect(page.getByText('This quote passes every check and can be submitted.')).toBeVisible();
  });
});

test('a submitted quote rests in the book at exactly the displayed prices', async ({ page }) => {
  await page.goto('/#/play/classic-00010f10ffab');
  await page.getByLabel('Bid price (ticks)').fill('9996');
  await page.getByLabel('Ask price (ticks)').fill('10005');
  await page.getByLabel('Size (units)').fill('2');
  await page.getByLabel('Size (units)').press('ArrowUp');
  await expect(page.getByLabel('Size (units)')).toHaveValue('3');
  await page.getByRole('button', { name: 'Submit quote' }).click();
  await expect(page.getByText('Quote placed: buy 3 at 9996 ticks and sell 3 at 10005 ticks.')).toBeVisible();
  const open = page.getByRole('region', { name: 'Your open orders' });
  await expect(open).toContainText('Buy 3 of 3 at 9996 ticks');
  await expect(open).toContainText('Sell 3 of 3 at 10005 ticks');
  const market = page.getByRole('region', { name: 'Market depth' });
  await expect(market).toContainText('Best bid 9996 ticks for 3 units');
  await expect(market).toContainText('Best ask 10005 ticks for 3 units');

  await page.getByLabel('Bid price (ticks)').fill('10006');
  await expect(page.getByRole('button', { name: 'Submit quote' })).toBeDisabled();
  await expect(page.getByText('Crossed quote: your bid (10006) must be below your ask (10005).')).toBeVisible();
});
