import { expect, test } from '@playwright/test';

test.describe('static app smoke', () => {
  test('loads the local build with an accessible shell and no errors', async ({ page }) => {
    const consoleErrors: string[] = [];
    const externalRequests: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(err.message));
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (!['127.0.0.1', 'localhost'].includes(url.hostname) && url.protocol !== 'data:') externalRequests.push(req.url());
    });

    await page.goto('/');

    await expect(page).toHaveTitle('Market Maker Academy');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn market making by playing');
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('main').getByRole('status')).toContainText(/play full sessions in \d+ scenarios/);
    expect(consoleErrors).toEqual([]);
    expect(externalRequests).toEqual([]);
  });

  test('skip link is the first keyboard stop and moves focus to main', async ({ page, browserName }) => {
    // Playwright's WebKit for Windows never moves focus with Tab (KNOWN_LIMITATIONS.md); Chromium and Firefox run this.
    test.skip(browserName === 'webkit', 'WebKit on Windows: no Tab focus navigation in the test browser');
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });

  test('renders without horizontal overflow on a 360px-wide screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
});
