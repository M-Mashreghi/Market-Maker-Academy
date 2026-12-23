import { describe, expect, it } from 'vitest';
import { formatMinor } from '../core/domain/units';
import type { CashMinor } from '../core/types';
import { priceUsd, signedUsd, usd } from './format';

describe('USD display formatting (TASK-8.1.4)', () => {
  it('formats exact minor units as dollars with grouping and signs', () => {
    expect([usd(0), usd(5), usd(-5), usd(99_99), usd(1_000_000), usd(-123_456_789)]).toEqual(['$0.00', '$0.05', '-$0.05', '$99.99', '$10,000.00', '-$1,234,567.89']);
    expect([signedUsd(150), signedUsd(-150), signedUsd(0)]).toEqual(['+$1.50', '-$1.50', '$0.00']);
    expect(priceUsd(9_901, 1)).toBe('$99.01');
    expect(priceUsd(400, 25)).toBe('$100.00');
  });

  it('is exact at the safe-integer edge, where float formatting would round', () => {
    expect(usd(Number.MAX_SAFE_INTEGER)).toBe('$90,071,992,547,409.91');
    expect(usd(-Number.MAX_SAFE_INTEGER)).toBe('-$90,071,992,547,409.91');
    // Same digits as the engine's exact formatter, only grouped and with a sign.
    for (const v of [1, 10, 999, 1000, 123_456, 9_007_199_254_740_991]) expect(usd(v).replace(/[$,]/g, '')).toBe(formatMinor(v as CashMinor));
  });

  it('refuses values that are not exact integers instead of rounding them', () => {
    for (const bad of [0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) expect(() => usd(bad)).toThrow(RangeError);
    expect(() => priceUsd(1, 0)).toThrow(RangeError);
    expect(() => priceUsd(1.5, 1)).toThrow(RangeError);
  });
});
