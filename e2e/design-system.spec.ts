import { expect, test } from '@playwright/test';

const bodyBackground = (page: import('@playwright/test').Page) =>
  page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test.describe('visual system', () => {
  test('follows the system light and dark color schemes', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    expect(await bodyBackground(page)).toBe('rgb(255, 255, 255)');

    await page.emulateMedia({ colorScheme: 'dark' });
    expect(await bodyBackground(page)).toBe('rgb(11, 18, 32)');
  });

  test('an explicit data-theme overrides the system preference', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto('/');
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
    expect(await bodyBackground(page)).toBe('rgb(255, 255, 255)');
  });

  test('status panel is a named region with a text-labelled, polite status message', async ({ page }) => {
    await page.goto('/');
    const region = page.getByRole('region', { name: 'Project status' });
    await expect(region).toBeVisible();
    await expect(region.getByRole('status')).toHaveText(/^Note: Version \d+\.\d+\.\d+\. You can play full sessions in \d+ scenarios/);
  });

  test('disables component transitions when the user prefers reduced motion', async ({ page }) => {
    const buttonTransition = () =>
      page.evaluate(() => {
        const button = document.createElement('button');
        button.className = 'ui-button ui-button--primary';
        document.body.append(button);
        const value = getComputedStyle(button).transitionDuration;
        button.remove();
        return value;
      });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');
    expect(await buttonTransition()).toBe('0.12s');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await buttonTransition()).toBe('0s');
  });
});
