import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { build } from 'vite';

/**
 * Static deploy proof (TASK-0.6.4). Each build is served under the nested
 * project path `/Market-Maker-Academy/` by a tiny server with GitHub
 * Pages-like rules: files inside the folder are served, a folder serves its
 * index.html, everything else is a 404. No API exists. The app must load every
 * asset, route by hash and survive a reload of a nested route.
 */

const ROOT = join(import.meta.dirname, '..');
const PREFIX = '/Market-Maker-Academy/';
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.map': 'application/json',
};

function serveStatic(dir: string): Promise<{ server: Server; origin: string }> {
  const server = createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    if (!pathname.startsWith(PREFIX) || req.method !== 'GET') {
      res.writeHead(404).end('Not found');
      return;
    }
    let file = normalize(join(dir, pathname.slice(PREFIX.length)));
    if (!file.startsWith(dir + sep) && file !== dir) {
      res.writeHead(404).end('Not found');
      return;
    }
    try {
      if (statSync(file).isDirectory()) file = join(file, 'index.html');
      const body = readFileSync(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
    } catch {
      res.writeHead(404).end('Not found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve({ server, origin: `http://127.0.0.1:${port}` });
    });
  });
}

function watchFailures(page: Page) {
  const failures: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => failures.push(`failed ${r.url()}`));
  page.on('pageerror', (e) => failures.push(`page error ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') failures.push(`console ${m.text()}`);
  });
  return failures;
}

async function expectNestedPathWorks(page: Page, origin: string) {
  const failures = watchFailures(page);
  const assets: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/assets/')) assets.push(r.url());
  });

  await page.goto(`${origin}${PREFIX}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn market making by playing');
  expect(assets.length).toBeGreaterThanOrEqual(2);
  for (const url of assets) expect(url.startsWith(`${origin}${PREFIX}assets/`), url).toBe(true);

  // Deep link straight to a nested hash route, then reload it.
  await page.goto(`${origin}${PREFIX}#/learn`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Academy');
  const reload = await page.reload();
  expect(reload?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Academy');

  // A parameterized route and an unknown route stay in the app.
  await page.goto(`${origin}${PREFIX}#/play/S01-demo`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trading desk');
  await page.goto(`${origin}${PREFIX}#/nowhere`);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');

  // In-app links keep the folder and the hash.
  await page.getByRole('link', { name: 'Go to the home page' }).click();
  await expect(page).toHaveURL(`${origin}${PREFIX}#/`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Learn market making by playing');

  expect(failures).toEqual([]);
}

test.describe('static deploy on a nested repository path', () => {
  test('the default relative build works under /Market-Maker-Academy/', async ({ page }) => {
    const { server, origin } = await serveStatic(join(ROOT, 'dist'));
    try {
      await expectNestedPathWorks(page, origin);
      // The host has no API and nothing outside the folder: this must stay a 404.
      expect((await page.request.get(`${origin}/api/health`)).status()).toBe(404);
    } finally {
      server.close();
    }
  });

  test('an MMA_BASE_PATH=/Market-Maker-Academy/ build works under the same path', async ({ page }) => {
    test.setTimeout(120_000);
    const outDir = mkdtempSync(join(tmpdir(), 'mma-pages-'));
    const previous = process.env.MMA_BASE_PATH;
    process.env.MMA_BASE_PATH = PREFIX;
    try {
      await build({ root: ROOT, configFile: join(ROOT, 'vite.config.ts'), logLevel: 'silent', build: { outDir, emptyOutDir: true } });
    } finally {
      if (previous === undefined) delete process.env.MMA_BASE_PATH;
      else process.env.MMA_BASE_PATH = previous;
    }
    const html = readFileSync(join(outDir, 'index.html'), 'utf8');
    expect(html).toContain(`src="${PREFIX}assets/`);
    const { server, origin } = await serveStatic(outDir);
    try {
      await expectNestedPathWorks(page, origin);
    } finally {
      server.close();
      rmSync(outDir, { recursive: true, force: true });
    }
  });
});
