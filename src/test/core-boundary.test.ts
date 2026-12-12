import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scanCoreSource } from './boundary';

const CORE_DIR = join(import.meta.dirname, '..', 'core');

function listCoreSources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listCoreSources(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : [];
  });
}

describe('core purity boundary', () => {
  it('finds core source files to scan', () => {
    expect(listCoreSources(CORE_DIR).length).toBeGreaterThan(0);
  });

  it('has no React, UI, browser, network, wall-clock or random usage in src/core', () => {
    const report = listCoreSources(CORE_DIR).flatMap((file) =>
      scanCoreSource(readFileSync(file, 'utf8')).map((v) => `${relative(CORE_DIR, file)}:${v.line} ${v.rule}: ${v.text}`),
    );
    expect(report).toEqual([]);
  });

  it('has no .tsx (UI component) files in src/core', () => {
    expect(listCoreSources(CORE_DIR).filter((f) => f.endsWith('.tsx'))).toEqual([]);
  });

  it.each([
    ["import { useState } from 'react';", 'no-react-in-core'],
    ["import { App } from '../../app/App';", 'no-ui-layer-import'],
    ["import { readFileSync } from 'node:fs';", 'no-node-builtins'],
    ['const r = Math.random();', 'no-math-random'],
    ['const t = Date.now();', 'no-wall-clock'],
    ['const d = new Date();', 'no-wall-clock'],
    ['setTimeout(tick, 10);', 'no-timers'],
    ["localStorage.setItem('k', 'v');", 'no-browser-globals'],
    ["await fetch('https://example.invalid');", 'no-network'],
    ["eval('1+1');", 'no-dynamic-code'],
  ])('rejects forbidden source: %s', (source, rule) => {
    expect(scanCoreSource(source).map((v) => v.rule)).toContain(rule);
  });

  it('ignores banned names that only appear in comments', () => {
    expect(scanCoreSource('// never call Math.random() here\n/* Date.now() */ const x = 1;')).toEqual([]);
  });
});
