import { describe, expect, it } from 'vitest';
import { SHIPPED_ACADEMY } from './content';
import { gradeResponse } from './grading';
import type { Question } from './schema';

if (!SHIPPED_ACADEMY.ok) throw new Error(SHIPPED_ACADEMY.problems.join('\n'));
const academy = SHIPPED_ACADEMY.value;
const q = (id: string): Question => {
  const found = academy.questions.get(id);
  if (found === undefined) throw new Error(id);
  return found;
};
/** The key's text for a single-select question, or the numeric key. */
const key = (id: string): string | number => {
  const x = q(id);
  if (x.type === 'numeric') return x.answer.value;
  if (x.type === 'single_select') return x.options.find((o) => x.correctIds.includes(o.id))?.text ?? '';
  throw new Error(`${id} is ${x.type}`);
};
const n = (v: number) => v.toLocaleString('en-US');
const walk = (levels: readonly (readonly [number, number])[], units: number) => {
  let left = units;
  let paid = 0;
  for (const [price, size] of levels) {
    const take = Math.min(left, size);
    paid += take * price;
    left -= take;
  }
  return paid / units;
};
const maxDrawdown = (path: readonly number[]) => {
  let peak = -Infinity;
  let worst = 0;
  for (const v of path) {
    peak = Math.max(peak, v);
    worst = Math.max(worst, peak - v);
  }
  return worst;
};
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('launch question set: every computed key recomputed independently (TASK-5.6.2)', () => {
  it('numeric keys', () => {
    expect(key('Q030')).toBe((9_996 + 10_004) / 2);
    expect(key('Q032')).toBe(walk([[9_998, 4], [9_997, 6], [9_995, 10]], 12));
    expect(key('Q040')).toBe(-3 * 9_997 + 10_004 + 2 * 10_001);
    expect(key('Q042')).toBe(maxDrawdown([0, -4, 10, 16, 3, 12, -2]));
    expect(key('Q047')).toBe(mean([3, 4, 3, 2].map(Math.abs)));
    expect(key('Q049')).toBe(10_000 + 2 * 2 - 3);
    expect(key('Q053')).toBeCloseTo(0.2 * 15, 12);
    expect(key('Q056')).toBe(mean([12, -4, 6, -2]));
    expect(key('Q060')).toBe(2 * (10_003 - 10_000) + 2 * (10_000 - 9_997));
    expect(key('Q026')).toBeCloseTo(0.6 * 4 + 0.4 * -5, 12);
    expect(key('Q029')).toBe(Math.min(3, 6 - 4));
  });

  it('single-select keys', () => {
    expect(key('Q033')).toBe(`${0.5 * 30} ticks`);
    const narrow = 2 * 6;
    const wide = 6 * 2;
    expect(narrow).toBe(wide);
    expect(key('Q035')).toBe(`Both capture ${narrow} ticks`);
    expect(key('Q043')).toBe(`${9_990 - 9_998} ticks`);
    expect(key('Q050')).toBe(n(10_000 - -6 * 0.5));
    expect(key('Q058')).toBe(`${-39_980 + 4 * 9_990} ticks`);
    expect(key('Q037')).toBe(`${n(9_998 + 1)} to ${n(10_002 + 1)}`);
    expect(key('Q041')).toMatch(/^A bid for 3 units is refused/);
    expect(8 + 3).toBeGreaterThan(10);
    expect(key('Q048')).toBe('Your 2 units at 10,001, then 1 of the rival\'s units at 10,002');
  });

  it('the order-entry key: a market sell of 4 is right, a limit sell or another size is not', () => {
    const x = q('Q038');
    expect(gradeResponse(x, { kind: 'order', order: { kind: 'place_market', side: 'sell', quantity: 4 } }).attempt.correct).toBe(true);
    expect(gradeResponse(x, { kind: 'order', order: { kind: 'place_limit', side: 'sell', priceTicks: 9_998, quantity: 4 } }).attempt.correct).toBe(false);
    expect(gradeResponse(x, { kind: 'order', order: { kind: 'place_market', side: 'sell', quantity: 5 } }).attempt.correct).toBe(false);
    expect(gradeResponse(x, { kind: 'order', order: { kind: 'place_market', side: 'buy', quantity: 4 } }).attempt.correct).toBe(false);
  });

  it('every option text of a single-select question is distinct', () => {
    for (const x of academy.questions.values()) {
      if (x.type !== 'single_select') continue;
      const texts = x.options.map((o) => o.text.trim().toLowerCase());
      expect(new Set(texts).size, x.id).toBe(texts.length);
    }
  });

  it('meets the protocol coverage: 60+ questions, 2+ per lesson, knowledge and application on every level', () => {
    expect(academy.questions.size).toBeGreaterThanOrEqual(60);
    for (const l of academy.lessons) expect(l.checkQuestionIds.length, l.id).toBeGreaterThanOrEqual(2);
    for (let level = 1; level <= 8; level += 1) {
      const kinds = new Set(academy.lessons.filter((l) => l.level === level).flatMap((l) => l.checkQuestionIds.map((id) => q(id).assesses)));
      expect([...kinds].sort(), `level ${level}`).toEqual(['application', 'knowledge']);
    }
    for (const c of ['calculation', 'market_event', 'risk_misconception'] as const) expect([...academy.questions.values()].filter((x) => x.categories.includes(c)).length, c).toBeGreaterThanOrEqual(10);
  });
});
