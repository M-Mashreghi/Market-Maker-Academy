import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Supply chain (TASK-8.6.3): the committed lockfile pins every dependency, from the public registry, with an integrity hash. */
describe('lockfile', () => {
  const root = process.cwd();
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
  const lock = JSON.parse(readFileSync(join(root, 'package-lock.json'), 'utf8')) as {
    lockfileVersion: number;
    packages: Record<string, { version?: string; resolved?: string; integrity?: string; link?: boolean; dependencies?: Record<string, string>; devDependencies?: Record<string, string> }>;
  };

  it('matches package.json exactly', () => {
    expect(lock.lockfileVersion).toBe(3);
    expect(lock.packages['']?.dependencies).toEqual(pkg.dependencies);
    expect(lock.packages['']?.devDependencies).toEqual(pkg.devDependencies);
    for (const name of [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)]) expect(lock.packages[`node_modules/${name}`]?.version, name).toBeTruthy();
  });

  it('pins every installed package to the public registry with an integrity hash', () => {
    const installed = Object.entries(lock.packages).filter(([path, p]) => path !== '' && p.link !== true);
    expect(installed.length).toBeGreaterThan(50);
    const loose = installed.filter(([, p]) => !p.version || !p.integrity?.startsWith('sha512-') || !p.resolved?.startsWith('https://registry.npmjs.org/'));
    expect(loose.map(([path]) => path)).toEqual([]);
  });

  it('ships only React at run time', () => {
    expect(Object.keys(pkg.dependencies).sort()).toEqual(['react', 'react-dom']);
  });
});
