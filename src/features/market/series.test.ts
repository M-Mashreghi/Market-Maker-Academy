import { describe, expect, it } from 'vitest';
import type { MarketSample } from '../../app/adapter';
import { clockText, priceScale, sampleAt, stepPath, thinSeries } from './series';

const sample = (at: number, bid: number | null): MarketSample => ({ at, bidTicks: bid, askTicks: bid === null ? null : bid + 4, lastTradeTicks: null, markTicks: 10_000, othersTradeTicks: null, cashMinor: 0, position: 0 });

describe('chart series', () => {
  it('thins a 50,000-step history to a bounded size and keeps its extremes, gaps and ends', () => {
    const long = Array.from({ length: 50_000 }, (_, i) => sample(i * 2, i === 31_337 ? 9_000 : i === 40_001 ? null : 10_000 + (i % 7)));
    const thin = thinSeries(long, 'bidTicks', 100_000);
    expect(thin.length).toBeLessThanOrEqual(240 * 5);
    expect(Math.min(...thin.map((p) => p.ticks ?? Infinity))).toBe(9_000);
    expect(thin.some((p) => p.ticks === null)).toBe(true);
    expect(thin[0]).toEqual({ at: 0, ticks: 10_000 });
    expect(thin[thin.length - 1]?.at).toBe(99_998);
  });

  it('leaves short histories unchanged', () => {
    expect(thinSeries([sample(0, null), sample(5, 10)], 'askTicks', 100)).toEqual([{ at: 0, ticks: null }, { at: 5, ticks: 14 }]);
  });

  it('builds clean axis steps that cover every price', () => {
    for (const prices of [[], [10_000], [9_991, 10_007], [9_700, 10_260], [2, 99_999]]) {
      const s = priceScale(prices, 10_000);
      expect(s.ticks.length).toBeGreaterThanOrEqual(3);
      expect(s.ticks.length).toBeLessThanOrEqual(8);
      for (const p of prices) expect(p >= s.min && p <= s.max).toBe(true);
    }
  });

  it('breaks the line where a side of the book was empty', () => {
    const d = stepPath([{ at: 0, ticks: 5 }, { at: 2, ticks: null }, { at: 4, ticks: 6 }], (t) => t, (t) => t, 9);
    expect(d).toBe('M0.0 5.0H2.0M4.0 6.0H9.0');
    expect(stepPath([], (t) => t, (t) => t, 9)).toBe('');
  });

  it('finds the sample in force at a time, and formats the clock', () => {
    const s = [sample(0, 1), sample(10, 2), sample(10, 3), sample(20, 4)];
    expect(sampleAt(s, 10)?.bidTicks).toBe(3);
    expect(sampleAt(s, 19)?.bidTicks).toBe(3);
    expect(sampleAt(s, -1)).toBeUndefined();
    expect(clockText(65_999)).toBe('1:05');
  });
});
