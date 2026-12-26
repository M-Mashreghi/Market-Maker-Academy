import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * TASK-8.2: automated WCAG 2.2 A and AA checks (axe-core) on every core
 * route, in light and dark color schemes, on desktop and a 360 px phone.
 * Automated checks find only part of the problems; the manual keyboard
 * path below and docs/ACCESSIBILITY.md cover the rest.
 */
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const ROUTES: readonly (readonly [string, string])[] = [
  ['home', '#/'],
  ['play', '#/play'],
  ['run', '#/play/classic-00010f10ffab'],
  ['academy', '#/learn'],
  ['lesson', '#/learn/L05'],
  ['scenarios', '#/scenarios'],
  ['exams', '#/exams'],
  ['quiz', '#/exams/level-1'],
  ['daily', '#/daily'],
  ['progress', '#/stats'],
  ['settings', '#/settings'],
  ['not found', '#/nowhere'],
];

async function violations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return result.violations.map((v) => `${v.id} (${v.impact ?? 'n/a'}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(', ')}`);
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`${scheme} scheme`, () => {
    test.use({ colorScheme: scheme });
    for (const [name, hash] of ROUTES) {
      test(`${name} has no WCAG A/AA violations`, async ({ page }) => {
        await page.goto(`/${hash}`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });
    }

    test('debrief and replay of a finished run have no WCAG A/AA violations', async ({ page }) => {
      await page.goto('/#/play/classic-00010f10ffab');
      await page.getByRole('button', { name: 'End session' }).click();
      await page.getByRole('button', { name: 'Yes, end it now' }).click();
      expect(await violations(page)).toEqual([]);
      await page.getByRole('link', { name: 'See your debrief' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
      expect(await violations(page)).toEqual([]);
      await page.getByRole('link', { name: 'Watch the replay' }).click();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  });
}

test.describe('phone width', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });
  for (const scheme of ['light', 'dark'] as const) {
    test(`the phone desk summary shows a gain or loss in words and passes in ${scheme} colors`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/#/play/classic-00010f10ffab');
      const summary = page.locator('.desk-summary');
      await expect(summary).toBeVisible();
      for (let i = 0; i < 6 && (await summary.textContent())?.includes('(even)'); i += 1) await page.getByRole('button', { name: 'Play one round' }).click();
      await expect(summary).toContainText(/Profit or loss [+-]\$\d+\.\d{2} \((gain|loss)\)/);
      expect(await violations(page)).toEqual([]);
      // Jumping to the quote form moves focus there.
      await page.getByRole('navigation', { name: 'Desk sections' }).getByRole('button', { name: 'Your quote' }).click();
      await expect(page.getByRole('heading', { level: 2, name: 'Your quote' })).toBeFocused();
    });
  }

  for (const [name, hash] of ROUTES.filter(([n]) => ['run', 'lesson', 'quiz', 'daily'].includes(n))) {
    test(`${name} has no WCAG A/AA violations on a phone`, async ({ page }) => {
      await page.goto(`/${hash}`);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  }
});

/**
 * Wide fonts (CI found this on Linux, whose default fonts are wider than Windows'): with Verdana or DejaVu Sans
 * at 200% text on a 320 px screen, every table that has to scroll is a focusable, named region, nothing else
 * scrolls, and the page never scrolls sideways (WCAG 1.4.10, 2.1.1).
 */
test.describe('wide fonts at 320 px and 200% text', () => {
  test.use({ viewport: { width: 320, height: 700 } });
  async function widen(page: Page) {
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
      document.documentElement.style.fontFamily = 'Verdana, "DejaVu Sans", sans-serif';
    });
  }
  const unreachableScrollers = (page: Page) =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('body *')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1 && ['auto', 'scroll'].includes(getComputedStyle(e).overflowX))
        .filter((e) => e.tabIndex < 0 || e.getAttribute('aria-label') === null)
        .map((e) => `${e.tagName.toLowerCase()}.${e.className}`),
    );
  const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  test('the desk and debrief keep every scrolling table reachable and never scroll sideways', async ({ page }) => {
    await page.goto('/#/play/classic-00010f10ffab');
    await widen(page);
    await page.getByRole('button', { name: 'Submit quote' }).click();
    for (let i = 0; i < 3; i += 1) await page.getByRole('button', { name: 'Play one round' }).press('Enter');
    // The depth tables really do overflow here, so the check below is not vacuous.
    const asks = page.getByRole('region', { name: 'Asks: sell orders, lowest price first' });
    expect(await asks.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
    expect(await unreachableScrollers(page)).toEqual([]);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    expect(await violations(page)).toEqual([]);
    await page.getByRole('button', { name: 'End session' }).press('Enter');
    await page.getByRole('button', { name: 'Yes, end it now' }).press('Enter');
    await page.getByRole('link', { name: 'See your debrief' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Debrief');
    await widen(page);
    expect(await unreachableScrollers(page)).toEqual([]);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    expect(await violations(page)).toEqual([]);
  });

  // CI found this in WebKit on Linux: a file picker is as wide as its own button and text unless it is told to shrink.
  test('pages with a file picker never scroll sideways', async ({ page }) => {
    for (const hash of ['#/stats', '#/scenarios']) {
      await page.goto(`/${hash}`);
      await expect(page.locator('input[type="file"]').first()).toBeVisible();
      await widen(page);
      expect(await sideways(page), hash).toBeLessThanOrEqual(0);
    }
  });
});
