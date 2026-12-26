import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Open-source release files (TASK-9.3, 9.4): the license and contributor
 * files exist and agree, the README shows real screenshots, and every
 * relative link in the public-facing documents resolves to a file.
 */
const ROOT = join(import.meta.dirname, '..', '..');
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8').replace(/\r\n/g, '\n');

const PUBLIC_DOCS = [
  'README.md',
  'CONTRIBUTING.md',
  'CODE_OF_CONDUCT.md',
  'SECURITY.md',
  'GETTING_STARTED.md',
  '.github/pull_request_template.md',
  'docs/CI.md',
  'docs/DEPLOYMENT.md',
  'docs/DEMO_CAPTURE.md',
  'docs/LABELS.md',
  'docs/VERSIONING.md',
  'docs/THIRD_PARTY_LICENSES.md',
  'docs/SCENARIO_AUTHORING.md',
  'docs/setup/LOCAL_DEVELOPMENT.md',
  'docs/SUPPORT.md',
  'docs/GOOD_FIRST_ISSUES.md',
  'docs/MAINTAINER_RELEASE_CHECKLIST.md',
];

/** Relative Markdown link targets, without anchors; external and in-page links are skipped. */
function relativeLinks(text: string): string[] {
  const targets = [...text.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1] ?? '');
  return targets.filter((t) => !/^(https?:|mailto:|#)/.test(t)).map((t) => t.split('#')[0] ?? '');
}

describe('open-source release files', () => {
  it('license is MIT everywhere it is stated', () => {
    const license = read('LICENSE');
    expect(license.startsWith('MIT License\n\nCopyright (c) 2026 ')).toBe(true);
    expect(license).toContain('THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND');
    const pkg = JSON.parse(read('package.json')) as { license?: string; private?: boolean; dependencies: Record<string, string> };
    expect(pkg.license).toBe('MIT');
    const lock = JSON.parse(read('package-lock.json')) as { packages: Record<string, { license?: string }> };
    expect(lock.packages['']?.license).toBe('MIT');
    expect(read('README.md')).toContain('[MIT](./LICENSE)');
  });

  it('the version on the home page is the package version', () => {
    const pkg = JSON.parse(read('package.json')) as { version: string };
    expect(read('src/app/version.ts')).toContain(`export const APP_VERSION = '${pkg.version}';`);
    const lock = JSON.parse(read('package-lock.json')) as { version: string; packages: Record<string, { version?: string }> };
    expect([lock.version, lock.packages['']?.version]).toEqual([pkg.version, pkg.version]);
  });

  it('ships only runtime dependencies listed in the third-party license audit', () => {
    const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string> };
    const audit = read('docs/THIRD_PARTY_LICENSES.md');
    for (const name of Object.keys(pkg.dependencies)) expect(audit, name).toContain(`| \`${name}\` | MIT |`);
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['react', 'react-dom']);
  });

  it('every relative link in the public documents resolves', () => {
    const broken: string[] = [];
    for (const doc of PUBLIC_DOCS) {
      for (const target of relativeLinks(read(doc))) {
        if (target === '') continue;
        const path = normalize(join(ROOT, dirname(doc), decodeURIComponent(target)));
        if (!existsSync(path)) broken.push(`${doc} -> ${target}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('the README shows screenshots of the real build, each with alt text', () => {
    const readme = read('README.md');
    const images = [...readme.matchAll(/!\[([^\]]*)\]\(\.\/(docs\/media\/[a-z-]+\.(?:png|gif))\)/g)];
    expect(images.map((m) => m[2]).sort()).toEqual(['docs/media/debrief.png', 'docs/media/demo.gif', 'docs/media/desk.png', 'docs/media/home.png', 'docs/media/lesson.png']);
    for (const [, alt, path] of images) {
      expect(alt?.length, path).toBeGreaterThan(8);
      const png = readFileSync(join(ROOT, path ?? ''));
      expect(png.subarray(0, 4).toString('latin1'), path).toMatch(/^.PNG$|^GIF8$/);
      expect(png.length, path).toBeLessThan(2 * 1024 * 1024);
    }
    // The capture spec is what produces them.
    const capture = read('e2e/capture.spec.ts') + read('e2e/demo-video.spec.ts');
    for (const name of ['home', 'desk', 'debrief', 'lesson']) expect(capture).toContain(`'${name}`);
  });

  it('the README makes no profit, realism or ranking promise', () => {
    const readme = read('README.md').toLowerCase();
    for (const phrase of ['guaranteed profit', 'real-time market data', 'global leaderboard', 'verified ranking']) {
      const at = readme.indexOf(phrase);
      if (at >= 0) expect(readme.slice(Math.max(0, at - 40), at), phrase).toMatch(/\bno\b|\bnot\b|never/);
    }
    expect(readme).toContain('nothing here is investment advice');
  });

  it('issue templates route security reports away from public issues', () => {
    expect(read('.github/ISSUE_TEMPLATE/config.yml')).toContain('blank_issues_enabled: false');
    expect(read('.github/ISSUE_TEMPLATE/bug_report.yml')).toContain('SECURITY.md');
    expect(read('CODE_OF_CONDUCT.md')).toContain('privately');
    expect(read('SECURITY.md')).toContain('Please do not put exploit details in a public issue');
  });
});
