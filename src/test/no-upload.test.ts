import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Every shipped source file (tests excluded). */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return e.name === 'test' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [path] : [];
  });
}

describe('no server upload (TASK-6.6.5)', () => {
  it('no shipped source uses a network API', () => {
    const network = /\b(fetch|XMLHttpRequest|sendBeacon|WebSocket|EventSource)\s*\(|new\s+(XMLHttpRequest|WebSocket|EventSource)\b|navigator\.sendBeacon/;
    const files = sources(join(process.cwd(), 'src'));
    expect(files.length).toBeGreaterThan(50);
    const offenders = files.filter((f) => network.test(readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')));
    expect(offenders).toEqual([]);
  });
});

describe('security audit of shipped code (TASK-8.6.1)', () => {
  const files = sources(join(process.cwd(), 'src'));
  const code = (f: string) => readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');

  it('never runs code from data: no eval, Function constructor, string timers or dynamic import of a computed address', () => {
    const exec = /\beval\s*\(|new\s+Function\b|\bFunction\s*\(|set(Timeout|Interval)\s*\(\s*['"`]|\bimport\s*\(\s*[^'"`]/;
    expect(files.filter((f) => exec.test(code(f)))).toEqual([]);
  });

  it('never writes raw HTML into the page', () => {
    const html = /dangerouslySetInnerHTML|\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write/;
    expect(files.filter((f) => html.test(code(f)))).toEqual([]);
  });

  it('uses no cookies or other storage outside the one IndexedDB database', () => {
    const storage = /document\.cookie|localStorage|sessionStorage|indexedDB\.open\s*\(/;
    const offenders = files.filter((f) => storage.test(code(f))).map((f) => f.replace(/\\/g, '/').replace(/^.*\/src\//, 'src/'));
    expect(offenders).toEqual([]);
  });

  it('links only to the project source and issue pages; every outside link opens without handing over this page', () => {
    const urls = new Set<string>();
    for (const f of files) for (const m of code(f).matchAll(/https?:\/\/[^\s'"`)<>]+/g)) urls.add(m[0]);
    urls.delete('http://www.w3.org/2000/svg');
    expect([...urls].every((u) => u.startsWith('https://github.com/M-Mashreghi/Market-Maker-Academy'))).toBe(true);
    for (const f of files) {
      for (const m of code(f).matchAll(/<a\b[^>]*href=\{(SOURCE_URL|ISSUES_URL|[A-Z_]+_URL)\}[^>]*>/g)) expect(m[0]).toContain('rel="noopener noreferrer"');
      expect(code(f)).not.toMatch(/target=["']_blank["'](?![^>]*noopener)/);
    }
  });
});
