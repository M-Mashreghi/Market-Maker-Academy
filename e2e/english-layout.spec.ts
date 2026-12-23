import { expect, test } from '@playwright/test';

/**
 * TASK-8.1.3: at a 320 px phone width, English copy wraps instead of being cut.
 * Prices, cash and risk labels must be readable in full: no page-wide
 * horizontal scrolling, and no element that clips its own text.
 */
test.use({ viewport: { width: 320, height: 720 } });

const clipped = () =>
  [...document.querySelectorAll<HTMLElement>('main *')]
    .filter((el) => {
      if (el.closest('.visually-hidden') !== null || el.closest('svg') !== null || el.childElementCount > 0 || (el.textContent ?? '').trim() === '') return false;
      const style = getComputedStyle(el);
      const hidesOverflow = style.overflowX === 'hidden' || style.overflowX === 'clip' || style.textOverflow === 'ellipsis';
      return hidesOverflow && el.scrollWidth > el.clientWidth + 1;
    })
    .map((el) => `${el.tagName.toLowerCase()}: ${(el.textContent ?? '').trim().slice(0, 40)}`);

for (const [name, hash] of [
  ['trading desk', '#/play/classic-00010f10ffab'],
  ['debrief', ''],
  ['daily challenge', '#/daily'],
  ['my progress', '#/stats'],
  ['a lesson', '#/learn/L13'],
] as const) {
  test(`${name} keeps prices and risk labels whole at 320 px`, async ({ page }) => {
    if (hash === '') {
      await page.goto('/#/play/classic-00010f10ffab');
      await page.getByRole('button', { name: 'End session' }).click();
      await page.getByRole('button', { name: 'Yes, end it now' }).click();
      await page.getByRole('link', { name: 'See your debrief' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
    } else {
      await page.goto(`/${hash}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(clipped)).toEqual([]);
    if (hash.startsWith('#/play')) {
      // Dollar amounts and the risk panel are present in full.
      await expect(page.getByRole('region', { name: 'Your account' })).toContainText('$10,000.00');
      await expect(page.getByRole('region', { name: 'Quote check' })).toContainText(/Cash the bid reserves\s*\$\d+\.\d{2} of \$10,000\.00 free/);
    }
  });
}
