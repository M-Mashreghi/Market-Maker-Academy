import { describe, expect, it } from 'vitest';
import { expectedValue, FAIR_DIE, formatFraction } from './expectedValue';
import { traceMarketOrder } from './orderTrace';

describe('order trace (real matching engine)', () => {
  it('a market buy of 1 lifts the best ask', () => {
    expect(traceMarketOrder('buy', 1)).toEqual({ fills: [{ priceTicks: 10_002, quantity: 1 }], filled: 1, expired: 0, totalTicks: 10_002, bestTicks: 10_002 });
  });

  it('a market buy of 8 walks three levels: 3 at 10,002, 4 at 10,003, 1 at 10,005', () => {
    const t = traceMarketOrder('buy', 8);
    expect(t.fills).toEqual([{ priceTicks: 10_002, quantity: 3 }, { priceTicks: 10_003, quantity: 4 }, { priceTicks: 10_005, quantity: 1 }]);
    expect(t.totalTicks).toBe(80_023);
    expect(t.totalTicks / t.filled).toBe(10_002.875);
  });

  it('a market sell hits bids from the highest down, and a remainder beyond the book expires', () => {
    expect(traceMarketOrder('sell', 2).fills).toEqual([{ priceTicks: 9_998, quantity: 2 }]);
    const t = traceMarketOrder('sell', 15);
    expect([t.filled, t.expired]).toEqual([12, 3]);
  });
});

describe('expected value', () => {
  it('fair die face value is 3.5; times 10 is 35', () => {
    expect(expectedValue(FAIR_DIE)).toEqual({ ok: true, numerator: 21, denominator: 6 });
    expect(formatFraction(21, 6)).toBe('3.5');
    const ten = FAIR_DIE.map((f) => ({ ...f, payoff: f.payoff * 10 }));
    const ev = expectedValue(ten);
    expect(ev.ok && formatFraction(ev.numerator, ev.denominator)).toBe('35');
  });

  it('a payoff of 60 only on a six is worth 10; told the roll is even it is worth 20', () => {
    const six = FAIR_DIE.map((f) => ({ ...f, payoff: f.payoff === 6 ? 60 : 0 }));
    const ev = expectedValue(six);
    expect(ev.ok && formatFraction(ev.numerator, ev.denominator)).toBe('10');
    const even = six.map((f, i) => ({ ...f, included: (i + 1) % 2 === 0 }));
    const cond = expectedValue(even);
    expect(cond.ok && formatFraction(cond.numerator, cond.denominator)).toBe('20');
    const faceEven = expectedValue(FAIR_DIE.map((f, i) => ({ ...f, included: (i + 1) % 2 === 0 })));
    expect(faceEven.ok && formatFraction(faceEven.numerator, faceEven.denominator)).toBe('4');
  });

  it('shows repeating decimals with the exact fraction, and explains impossible cases', () => {
    expect(formatFraction(35, 3)).toBe('11.67 (35/3 exactly)');
    expect(formatFraction(7, 4)).toBe('1.75');
    expect(expectedValue(FAIR_DIE.map((f) => ({ ...f, included: false })))).toMatchObject({ ok: false });
    expect(expectedValue(FAIR_DIE.map((f) => ({ ...f, weight: 0 })))).toMatchObject({ ok: false });
  });
});
