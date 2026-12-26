import { expect, test } from '@playwright/test';

/**
 * TASK-8.7.4: visual regression baselines for key screens, in Chromium.
 * Baselines are per platform (the file name says which) and exist for
 * Windows only: fonts differ between systems, and a missing baseline fails
 * the run, so other platforms skip these tests (KNOWN_LIMITATIONS.md 16). Update deliberately with
 * `npx playwright test e2e/visual.spec.ts --update-snapshots` after
 * looking at the difference images.
 */
const SCREENS: ReadonlyArray<readonly [string, string]> = [
  ['home', '/'],
  ['lesson', '/#/learn/L03'],
  ['desk', '/#/play/classic-00010f10ffab'],
  ['scenarios', '/#/scenarios'],
];

test.skip(process.platform !== 'win32', 'visual baselines are recorded on Windows only');

// No service worker: its "ready to work offline" notice arrives at a variable moment and changes the page height.
test.use({ serviceWorkers: 'block' });

for (const [name, path] of SCREENS) {
  test(`${name} looks as recorded`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Saved progress and labs load just after the first paint; wait until the page height settles.
    let height = -1;
    for (let i = 0; i < 20; i += 1) {
      const now = await page.evaluate(() => document.documentElement.scrollHeight);
      if (now === height) break;
      height = now;
      await page.waitForTimeout(250);
    }
    // The first screen only: full-page heights vary by a pixel or two between runs (fractional layout).
    await expect(page).toHaveScreenshot(`${name}.png`);
  });
}
