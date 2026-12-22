import { describe, expect, it } from 'vitest';
import { expectedValue, FAIR_DIE, formatFraction } from './expectedValue';
import { queueOrders, traceMarketOrder, traceOrder } from './orderTrace';

describe('order trace (real matching engine)', () => {
  it('a market buy of 1 lifts the best ask', () => {
    expect(traceMarketOrder('buy', 1)).toMatchObject({ fills: [{ priceTicks: 10_002, quantity: 1, owner: 'Other traders' }], filled: 1, expired: 0, rested: 0, totalTicks: 10_002, bestTicks: 10_002 });
  });

  it('a crossing limit buy of 8 at 10,003 trades 7 and rests 1 as the new best bid; cancelling removes it', () => {
    const t = traceOrder({ side: 'buy', quantity: 8, limitTicks: 10_003 });
    expect(t.fills.map((f) => [f.quantity, f.priceTicks])).toEqual([[3, 10_002], [4, 10_003]]);
    expect([t.filled, t.rested, t.expired]).toEqual([7, 1, 0]);
    expect(t.after.map((r) => [r.side, r.priceTicks, r.quantity])).toEqual([['sell', 10_005, 5], ['buy', 10_003, 1], ['buy', 9_998, 3], ['buy', 9_997, 4], ['buy', 9_995, 5]]);
    expect(t.afterCancel.find((r) => r.priceTicks === 10_003)).toBeUndefined();
    expect(t.afterCancel.filter((r) => r.side === 'buy').map((r) => r.priceTicks)).toEqual([9_998, 9_997, 9_995]);
  });

  it('a limit buy below the best ask does not cross and rests whole', () => {
    const t = traceOrder({ side: 'buy', quantity: 2, limitTicks: 10_001 });
    expect([t.filled, t.rested]).toEqual([0, 2]);
    expect(t.after.find((r) => r.side === 'buy')).toMatchObject({ priceTicks: 10_001, quantity: 2 });
  });

  it('time priority: at one price the earlier order fills first', () => {
    const second = traceOrder({ side: 'buy', quantity: 3 }, queueOrders(false));
    expect(second.fills.map((f) => [f.owner, f.quantity])).toEqual([['Trader A', 2], ['You', 1]]);
    const first = traceOrder({ side: 'buy', quantity: 3 }, queueOrders(true));
    expect(first.fills.map((f) => [f.owner, f.quantity])).toEqual([['You', 2], ['Trader A', 1]]);
    expect(traceOrder({ side: 'buy', quantity: 2 }, queueOrders(false)).fills.map((f) => f.owner)).toEqual(['Trader A']);
    expect(first.before.find((r) => r.priceTicks === 10_002)?.owners).toEqual(['You 2', 'Trader A 2', 'Trader B 3']);
  });

  it('a market buy of 8 walks three levels: 3 at 10,002, 4 at 10,003, 1 at 10,005', () => {
    const t = traceMarketOrder('buy', 8);
    expect(t.fills.map((f) => [f.quantity, f.priceTicks])).toEqual([[3, 10_002], [4, 10_003], [1, 10_005]]);
    expect(t.totalTicks).toBe(80_023);
    expect(t.totalTicks / t.filled).toBe(10_002.875);
  });

  it('a market sell hits bids from the highest down, and a remainder beyond the book expires', () => {
    expect(traceMarketOrder('sell', 2).fills.map((f) => [f.quantity, f.priceTicks])).toEqual([[2, 9_998]]);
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
