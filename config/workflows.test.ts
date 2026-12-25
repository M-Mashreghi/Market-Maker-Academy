import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** TASK-9.1: the workflows are read-only, never deploy by themselves, and CI runs every check a contributor runs locally. */
const dir = join(process.cwd(), '.github', 'workflows');
const workflows = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.yml')).map((f) => [f, readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n')]));
const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as { scripts: Record<string, string> };

describe('GitHub workflows', () => {
  it('are read-only by default, use no secrets and keep no checkout credentials', () => {
    expect(Object.keys(workflows).sort()).toEqual(['audit.yml', 'ci.yml', 'pages.yml']);
    for (const [name, text] of Object.entries(workflows)) {
      expect(text, name).toMatch(/^permissions:\n {2}contents: read$/m);
      expect(text, name).not.toMatch(/secrets\./);
      const checkouts = text.match(/uses: actions\/checkout@v\d+/g) ?? [];
      const locked = text.match(/persist-credentials: false/g) ?? [];
      expect(locked.length, name).toBe(checkouts.length);
    }
  });

  it('deploy only tested builds, audit only when the owner starts it, and CI never deploys', () => {
    // TASK-9.2: Pages deploys each push to main, but only the build that passed every gate and the smoke test.
    const pages = workflows['pages.yml'] ?? '';
    expect(pages).toMatch(/^on:\n {2}push:\n {4}branches: \[main\]\n {2}workflow_dispatch:\n\n/m);
    const gates = ['npm run typecheck', 'npm run lint', 'npm run test\n', 'npm run test:e2e', 'npm run build', 'e2e/deployed.spec.ts', 'upload-pages-artifact'];
    const at = gates.map((g) => pages.indexOf(g));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((x, y) => x - y)).toEqual(at);
    expect(pages).toMatch(/live-smoke:[\s\S]*needs: deploy[\s\S]*MMA_SITE_URL: \$\{\{ needs\.deploy\.outputs\.page_url \}\}/);
    expect(workflows['audit.yml']).toMatch(/^on:\n {2}workflow_dispatch:\n\n/m);
    expect(workflows['ci.yml']).toMatch(/^on:\n {2}pull_request:\n {4}branches: \[main\]\n {2}workflow_dispatch:\n/m);
    expect(workflows['ci.yml']).not.toMatch(/deploy-pages|pages: write|id-token/);
  });

  it('CI runs every check, every browser suite and the content validators, and keeps failure screenshots', () => {
    const ci = workflows['ci.yml'] ?? '';
    for (const script of ['typecheck', 'lint', 'test', 'build', 'test:e2e', 'test:e2e:browsers', 'audit:deps']) {
      expect(pkg.scripts[script], script).toBeTruthy();
      expect(ci, script).toContain(`npm run ${script}\n`);
    }
    for (const py of ['check_plan.py', 'verify_examples.py', 'check_governance.py', 'question_lint.py', 'curriculum_matrix.py', 'unittest discover -s scripts/tests']) expect(ci).toContain(py);
    expect(ci).toContain('npm ci');
    expect(ci).toContain('node-version-file: .nvmrc');
    expect(ci).toMatch(/if: failure\(\)\n\s+uses: actions\/upload-artifact@v4/);
  });
});
