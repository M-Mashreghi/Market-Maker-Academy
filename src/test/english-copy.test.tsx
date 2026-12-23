// @vitest-environment jsdom
/**
 * English-only copy checks (TASK-8.1.5). Runs with `npm run test`, so CI
 * enforces it. Four checks:
 * 1. No letters from scripts other than Latin (and Greek, used only for
 *    math symbols such as sigma and gamma) in shipped code, content or docs.
 * 2. One spelling per term (src/shared/terminology.ts) in player-facing
 *    text: content files and source code outside comments.
 * 3. No promise the product cannot keep (guaranteed profit, verified rank),
 *    unless the sentence denies it.
 * 4. Every route, rendered with real ids, has a heading, no placeholder text
 *    and a name on every control.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hrefFor, matchRoute, ROUTES } from '../app/routes';
import { screenFor } from '../app/screens';
import { claimsIn, PLACEHOLDERS, TERMS } from '../shared/terminology';

afterEach(cleanup);
const ROOT = process.cwd();

function files(dir: string, keep: (path: string) => boolean): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (['node_modules', 'dist', '.git', 'test-results', 'playwright-report', 'coverage', '.vitest'].includes(name)) continue;
    if (statSync(path).isDirectory()) out.push(...files(path, keep));
    else if (keep(path)) out.push(path);
  }
  return out;
}

const isTest = (p: string) => /\.(test|spec)\.tsx?$/.test(p) || p.includes(`${join('src', 'test')}`);
const SHIPPED_SOURCE = files(join(ROOT, 'src'), (p) => /\.(ts|tsx|css)$/.test(p) && !isTest(p));
const CONTENT = files(join(ROOT, 'content'), (p) => p.endsWith('.json'));
const DOCS = [...files(join(ROOT, 'docs'), (p) => p.endsWith('.md')), ...['README.md', 'GETTING_STARTED.md', 'CLAUDE.md', 'index.html'].map((f) => join(ROOT, f))];
const rel = (p: string) => relative(ROOT, p).replaceAll('\\', '/');

const LETTER = /\p{L}/gu;
const ALLOWED_SCRIPT = /\p{Script=Latin}|\p{Script=Greek}/u;
function foreignLetters(text: string): string[] {
  return [...new Set([...text.matchAll(LETTER)].map((m) => m[0]).filter((c) => !ALLOWED_SCRIPT.test(c)))];
}

/** Source text without comments, so only strings and JSX text are checked. */
const withoutComments = (code: string) => code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

function stringsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(stringsOf);
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(stringsOf);
  return [];
}

describe('English-only copy (TASK-8.1.5)', () => {
  it('finds no letters from other scripts in shipped code, content or docs', () => {
    expect(SHIPPED_SOURCE.length).toBeGreaterThan(100);
    expect(CONTENT.length).toBeGreaterThan(90);
    const found = [...SHIPPED_SOURCE, ...CONTENT, ...DOCS].flatMap((p) => {
      const bad = foreignLetters(readFileSync(p, 'utf8'));
      return bad.length === 0 ? [] : [`${rel(p)}: ${bad.join(' ')}`];
    });
    expect(found).toEqual([]);
    // The check itself notices other scripts, including look-alike Cyrillic.
    expect(foreignLetters('ask \u0430sk \u0645 \u4e2d')).toEqual(['\u0430', '\u0645', '\u4e2d']);
    expect(foreignLetters('sigma \u03c3 and gamma \u03b3, caf\u00e9')).toEqual([]);
  });

  it('uses one spelling per term in content and player-facing source text', () => {
    const texts = [
      ...CONTENT.map((p) => [rel(p), stringsOf(JSON.parse(readFileSync(p, 'utf8'))).join('\n')] as const),
      ...SHIPPED_SOURCE.filter((p) => !p.endsWith('terminology.ts')).map((p) => [rel(p), withoutComments(readFileSync(p, 'utf8'))] as const),
    ];
    const found = texts.flatMap(([path, text]) => TERMS.flatMap((t) => t.avoid.filter((re) => re.test(text)).map((re) => `${path}: ${String(re)} (use "${t.use}")`)));
    expect(found).toEqual([]);
    expect(TERMS.some((t) => t.avoid.some((re) => re.test('The order was cancelled.')))).toBe(true);
  });

  it('makes no promise the product cannot keep, and has no placeholder text in content', () => {
    const found = [
      ...CONTENT.flatMap((p) => stringsOf(JSON.parse(readFileSync(p, 'utf8'))).flatMap((s) => [...claimsIn(s), ...PLACEHOLDERS.filter((re) => re.test(s)).map(String)].map((c) => `${rel(p)}: ${c}`))),
      ...SHIPPED_SOURCE.filter((p) => !p.endsWith('terminology.ts')).flatMap((p) => claimsIn(withoutComments(readFileSync(p, 'utf8'))).map((c) => `${rel(p)}: ${c}`)),
    ];
    expect(found).toEqual([]);
    expect(claimsIn('This strategy has guaranteed profit.')).toEqual(['guaranteed profit']);
    expect(claimsIn('There is no leaderboard or global ranking.')).toEqual([]);
    expect(claimsIn('It is not a verified score.')).toEqual([]);
  });
});

const REAL_PARAMS: Readonly<Record<string, string>> = { runId: 'classic-00010f10ffab', lessonId: 'L01', examId: 'level-1', code: 'c1_classic_2_00010f10ffab_000000', mode: 'classic' };

describe('every route has complete English copy (TASK-8.1.2, 8.1.5)', () => {
  it.each(ROUTES.map((r) => [r.id, r.pattern] as const))('%s', (id, pattern) => {
    const params = Object.fromEntries([...pattern.matchAll(/:([A-Za-z]+)/g)].map((m) => [m[1], REAL_PARAMS[m[1] ?? ''] ?? 'x']));
    const match = matchRoute(hrefFor(id, params));
    if (match === null) throw new Error(id);
    const content = screenFor(match);
    const { container } = render(<>{content.body}</>);
    expect(content.heading).toMatch(/^[A-Z0-9]/);
    const text = container.textContent;
    expect(text.trim().length).toBeGreaterThan(20);
    expect(PLACEHOLDERS.filter((re) => re.test(text)).map(String)).toEqual([]);
    expect(claimsIn(text)).toEqual([]);
    expect(foreignLetters(text)).toEqual([]);
    for (const role of ['button', 'link', 'textbox', 'checkbox', 'combobox', 'spinbutton', 'radio', 'slider'] as const) {
      for (const el of screen.queryAllByRole(role)) expect(el).toHaveAccessibleName();
    }
  });
});
