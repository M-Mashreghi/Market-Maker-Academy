import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { build, type Rolldown } from 'vite';

const ROOT = join(import.meta.dirname, '..');

/**
 * Cross-environment determinism (TASK-1.9.1): bundle the pure golden harness
 * and run all 100 cases inside Chromium. The digests must equal the ones Node
 * pinned in src/test/replay-golden.json.
 */
test('the browser reproduces every pinned replay digest', async ({ page }) => {
  test.setTimeout(180_000);
  const output = await build({
    configFile: false,
    root: ROOT,
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      lib: { entry: join(ROOT, 'src/test/replayGolden.ts'), name: 'MMAGolden', formats: ['iife'], fileName: 'golden' },
    },
  });
  const bundles = (Array.isArray(output) ? output : [output]) as Rolldown.RolldownOutput[];
  const chunk = bundles.flatMap((b) => b.output).find((o) => o.type === 'chunk');
  if (chunk === undefined || chunk.type !== 'chunk') throw new Error('golden bundle missing');

  await page.goto('/');
  // The test bundle of the engine is injected as a script, which the page's content
  // security policy rightly forbids; run it through the test driver instead.
  await page.evaluate(chunk.code);
  const inBrowser = await page.evaluate(() => (window as unknown as { MMAGolden: { runAllGoldenCases: () => unknown[] } }).MMAGolden.runAllGoldenCases());
  const pinned = (JSON.parse(readFileSync(join(ROOT, 'src/test/replay-golden.json'), 'utf8')) as { cases: unknown[] }).cases;
  expect(inBrowser).toHaveLength(100);
  expect(inBrowser).toEqual(pinned);
});
