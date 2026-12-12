import { describe, expect, it } from 'vitest';
import { DEFAULT_BASE_PATH, resolveBasePath } from './basePath';

describe('resolveBasePath', () => {
  it('defaults to the relative base when unset or blank', () => {
    expect(resolveBasePath(undefined)).toBe(DEFAULT_BASE_PATH);
    expect(resolveBasePath('')).toBe('./');
    expect(resolveBasePath('   ')).toBe('./');
    expect(resolveBasePath('./')).toBe('./');
  });

  it.each(['/', '/Market-Maker-Academy/', '/a/b.c_d-e/', ' /Market-Maker-Academy/ '])('accepts %j', (raw) => {
    expect(resolveBasePath(raw)).toBe(raw.trim());
  });

  it.each([
    'Market-Maker-Academy',
    '/Market-Maker-Academy',
    'Market-Maker-Academy/',
    '//evil.example/',
    'https://example.com/app/',
    '/a/../b/',
    '/./',
    '/a b/',
    '/a?x=1/',
    '/a#b/',
    '.',
  ])('rejects %j with a message naming the variable', (raw) => {
    expect(() => resolveBasePath(raw)).toThrow(/MMA_BASE_PATH/);
  });
});
