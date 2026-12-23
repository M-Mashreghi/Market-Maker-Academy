import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** TASK-8.3.1 acceptance: reduced motion cannot change engine decisions, because the engine never sees it. */
describe('motion settings and the engine', () => {
  it('src/core never reads preferences, media queries or page attributes', () => {
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((n: string) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
    const files = walk(join(process.cwd(), 'src/core'));
    expect(files.length).toBeGreaterThan(30);
    expect(files.filter((p) => /preferences|reduced-motion|matchMedia|data-motion|dataset|document\./.test(readFileSync(p, 'utf8')))).toEqual([]);
  });

  it('the stylesheet turns motion off both for the system setting and for the Settings choice', () => {
    const css = readFileSync(join(process.cwd(), 'src/styles/global.css'), 'utf8');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\*, \*::before, \*::after \{ animation: none !important; transition: none !important;/);
    expect(css).toContain("html[data-motion='reduce'] *, html[data-motion='reduce'] *::before, html[data-motion='reduce'] *::after { animation: none !important; transition: none !important;");
  });
});
