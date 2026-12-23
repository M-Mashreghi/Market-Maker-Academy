import { expect, test } from '@playwright/test';

/**
 * TASK-8.6: the built page carries a strict content security policy, nothing
 * the app does breaks it, and no request leaves this site in the default flow.
 */
test('a full visit keeps to the content security policy and never contacts another site', async ({ page }) => {
  const offsite: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (!['data:', 'blob:'].includes(url.protocol) && url.host !== new URL(page.url() || 'http://127.0.0.1').host && url.hostname !== '127.0.0.1') offsite.push(r.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.addInitScript(() => {
    (window as unknown as { violations: string[] }).violations = [];
    document.addEventListener('securitypolicyviolation', (e) => (window as unknown as { violations: string[] }).violations.push(`${e.violatedDirective} ${e.blockedURI}`));
  });

  await page.goto('/');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain("connect-src 'self'");
  expect(csp).toContain("object-src 'none'");

  // Lessons with labs, a played session, its debrief and the share card, settings and progress.
  await page.goto('/#/learn/L03');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Page not found');
  await page.goto('/#/play/classic-00010f10ffab');
  await page.getByRole('button', { name: 'Submit quote' }).click();
  for (let i = 0; i < 3; i += 1) await page.getByRole('button', { name: 'Play one round' }).click();
  await page.getByRole('button', { name: 'End session' }).click();
  await page.getByRole('button', { name: 'Yes, end it now' }).click();
  await page.getByRole('link', { name: 'See your debrief' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Debrief');
  await page.goto('/#/settings');
  await expect(page.getByRole('heading', { name: 'Your data in this browser' })).toBeVisible();
  await page.goto('/#/stats');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('My progress');

  expect(await page.evaluate(() => (window as unknown as { violations: string[] }).violations)).toEqual([]);
  expect(errors.filter((e) => /Content Security Policy/i.test(e))).toEqual([]);
  expect(offsite).toEqual([]);
});

test('Delete all data in this browser really removes saved records and reloads as a fresh start', async ({ page }) => {
  await page.goto('/#/learn/L01');
  await page.waitForFunction(async () => (await navigator.serviceWorker.ready).active?.state === 'activated');
  // A saved record in the app's own database, and the offline copy in its cache.
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open('market-maker-academy', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('records');
      open.onsuccess = () => {
        const tx = open.result.transaction('records', 'readwrite');
        tx.objectStore('records').put({ marker: true }, 'e2e-marker');
        tx.oncomplete = () => (open.result.close(), resolve());
        tx.onerror = () => reject(tx.error);
      };
    });
  });
  expect(await page.evaluate(async () => (await caches.keys()).length)).toBe(1);

  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Delete all data in this browser' }).click();
  const reloaded = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Yes, delete everything' }).click();
  await reloaded;
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings');

  const marker = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const open = indexedDB.open('market-maker-academy', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('records');
        open.onsuccess = () => {
          const r = open.result.transaction('records').objectStore('records').get('e2e-marker');
          r.onsuccess = () => (open.result.close(), resolve(r.result ?? null));
        };
      }),
  );
  expect(marker).toBeNull();
});
