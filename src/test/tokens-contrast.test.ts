import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const TOKENS = readFileSync(join(import.meta.dirname, '..', 'styles', 'tokens.css'), 'utf8').replace(/\r\n/g, '\n');

function block(selectorStart: string): Record<string, string> {
  const start = TOKENS.indexOf(selectorStart);
  if (start < 0) throw new Error(`Selector not found: ${selectorStart}`);
  const open = TOKENS.indexOf('{', start);
  const close = TOKENS.indexOf('}', open);
  const body = TOKENS.slice(open + 1, close);
  return Object.fromEntries([...body.matchAll(/(--color-[a-z-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1] ?? '', (m[2] ?? '').toLowerCase()]));
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r = 0, g = 0, b = 0] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const light = block(":root,\n:root[data-theme='light']");
const darkForced = block(":root[data-theme='dark']");
const darkSystem = block(":root:not([data-theme='light'])");

const TEXT_PAIRS: ReadonlyArray<[string, string]> = [
  ['--color-text', '--color-bg'],
  ['--color-text', '--color-surface'],
  ['--color-text-muted', '--color-bg'],
  ['--color-text-muted', '--color-surface'],
  ['--color-accent', '--color-bg'],
  ['--color-accent-text', '--color-accent'],
  ['--color-buy', '--color-bg'],
  ['--color-sell', '--color-bg'],
  ['--color-gain', '--color-bg'],
  ['--color-loss', '--color-bg'],
  ['--color-error', '--color-bg'],
  ['--color-info', '--color-info-bg'],
  ['--color-success', '--color-success-bg'],
  ['--color-warning', '--color-warning-bg'],
  ['--color-error', '--color-error-bg'],
];

describe('design tokens', () => {
  it('computes WCAG contrast correctly for a known pair', () => {
    expect(contrast('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it('defines the same color tokens in light and both dark blocks', () => {
    expect(Object.keys(light).length).toBeGreaterThanOrEqual(20);
    expect(Object.keys(darkForced).sort()).toEqual(Object.keys(light).sort());
    expect(darkSystem).toEqual(darkForced);
  });

  it.each([
    ['light', light],
    ['dark', darkForced],
  ] as const)('meets WCAG AA 4.5:1 text contrast in the %s theme', (_name, theme) => {
    const failures = TEXT_PAIRS.flatMap(([fg, bg]) => {
      const ratio = contrast(theme[fg] ?? '', theme[bg] ?? '');
      return ratio >= 4.5 ? [] : [`${fg} on ${bg}: ${ratio.toFixed(2)}`];
    });
    expect(failures).toEqual([]);
  });

  it.each([
    ['light', light],
    ['dark', darkForced],
  ] as const)('meets 3:1 non-text contrast for borders and focus in the %s theme', (_name, theme) => {
    for (const token of ['--color-border', '--color-focus']) {
      expect(contrast(theme[token] ?? '', theme['--color-bg'] ?? '')).toBeGreaterThanOrEqual(3);
      expect(contrast(theme[token] ?? '', theme['--color-surface'] ?? '')).toBeGreaterThanOrEqual(3);
    }
  });
});
