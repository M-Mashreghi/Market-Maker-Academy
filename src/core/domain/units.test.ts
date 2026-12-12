import { describe, expect, it } from 'vitest';
import { LIMITS, type CashMinor, type PriceTicks, type Quantity, type TickValueMinor } from '../types';
import { unwrap } from './result';
import {
  actorId,
  basisPoints,
  cashMinor,
  checkedAdd,
  checkedMul,
  checkedSub,
  eventSeq,
  formatMinor,
  minorToTicks,
  notionalMinor,
  orderId,
  parseMinor,
  position,
  priceTicks,
  quantity,
  tickValueMinor,
  ticksToMinor,
  virtualTimeMs,
} from './units';

const code = (r: { ok: boolean; rejection?: { code: string } }) => (r.ok ? 'ok' : r.rejection?.code);
const MAX = Number.MAX_SAFE_INTEGER;

describe('unit constructors', () => {
  it('accepts valid prices and normalizes -0 nowhere else', () => {
    expect(priceTicks(1)).toEqual({ ok: true, value: 1 });
    expect(priceTicks(LIMITS.maxPriceTicks).ok).toBe(true);
    expect(Object.is(unwrap(cashMinor(-0)), 0)).toBe(true);
  });

  it.each([
    [0, 'INVALID_PRICE'],
    [-5, 'INVALID_PRICE'],
    [LIMITS.maxPriceTicks + 1, 'INVALID_PRICE'],
    [NaN, 'INVALID_PRICE'],
    [Infinity, 'INVALID_PRICE'],
    ['100', 'INVALID_PRICE'],
    [null, 'INVALID_PRICE'],
    [100.5, 'OFF_TICK_PRICE'],
    [0.5, 'INVALID_PRICE'],
  ])('rejects price %p with %s', (value, expected) => {
    expect(code(priceTicks(value))).toBe(expected);
  });

  it.each([0, -1, 1.5, LIMITS.maxQuantity + 1, '3', true, undefined])('rejects quantity %p (negative, zero, fractional, oversized, wrong type)', (value) => {
    expect(code(quantity(value))).toBe('INVALID_QUANTITY');
  });

  it('bounds cash, position, tick value, fee rate, time and sequence', () => {
    expect(code(cashMinor(-LIMITS.maxAbsCashMinor))).toBe('ok');
    expect(code(cashMinor(LIMITS.maxAbsCashMinor + 1))).toBe('NUMERIC_OVERFLOW');
    expect(code(cashMinor(1.25))).toBe('INVALID_AMOUNT');
    expect(code(position(-3))).toBe('ok');
    expect(code(position(LIMITS.maxQuantity + 1))).toBe('INVALID_QUANTITY');
    expect(code(tickValueMinor(0))).toBe('INVALID_PRICE');
    expect(code(basisPoints(10_001))).toBe('INVALID_FEE_RATE');
    expect(code(basisPoints(25))).toBe('ok');
    expect(code(virtualTimeMs(-1))).toBe('NUMERIC_OVERFLOW');
    expect(code(eventSeq(MAX + 1))).toBe('NUMERIC_OVERFLOW');
  });

  it('validates identifiers', () => {
    expect(code(orderId('ord-1:a_b.c'))).toBe('ok');
    expect(code(actorId('player'))).toBe('ok');
    for (const bad of ['', 'x'.repeat(65), 'a b', '<script>', 7]) {
      expect(code(orderId(bad))).toBe('INVALID_ID');
      expect(code(actorId(bad))).toBe('INVALID_ID');
    }
  });
});

describe('checked arithmetic (ADR-0007 overflow policy)', () => {
  it('adds, subtracts and multiplies within range', () => {
    expect(checkedAdd(2, 3)).toEqual({ ok: true, value: 5 });
    expect(checkedSub(2, 3)).toEqual({ ok: true, value: -1 });
    expect(checkedMul(-4, 5)).toEqual({ ok: true, value: -20 });
    expect(Object.is(unwrap(checkedMul(-4, 0)), 0)).toBe(true);
    expect(checkedMul(MAX, 1)).toEqual({ ok: true, value: MAX });
  });

  it('rejects any result outside the safe-integer range instead of rounding', () => {
    expect(code(checkedAdd(MAX, 1))).toBe('NUMERIC_OVERFLOW');
    expect(code(checkedSub(-MAX, 1))).toBe('NUMERIC_OVERFLOW');
    expect(code(checkedMul(2 ** 27, 2 ** 27))).toBe('NUMERIC_OVERFLOW');
    expect(code(checkedMul(-(2 ** 30), 2 ** 30))).toBe('NUMERIC_OVERFLOW');
    expect(code(checkedAdd(0.5, 1))).toBe('NUMERIC_OVERFLOW');
  });

  it('computes notional exactly and rejects the ADR worst case (1e6 * 1e8 * 1e4)', () => {
    const q = unwrap(quantity(2));
    const p = unwrap(priceTicks(10_000));
    const tv = unwrap(tickValueMinor(1));
    expect(notionalMinor(q, p, tv)).toEqual({ ok: true, value: 20_000 });
    const worst = notionalMinor(
      LIMITS.maxQuantity as Quantity,
      LIMITS.maxPriceTicks as PriceTicks,
      LIMITS.maxTickValueMinor as TickValueMinor,
    );
    expect(code(worst)).toBe('NUMERIC_OVERFLOW');
    // In the safe range but above the cash bound (1e14) is also rejected.
    expect(code(notionalMinor(1_000_000 as Quantity, 1_000_000 as PriceTicks, 1_000 as TickValueMinor))).toBe('NUMERIC_OVERFLOW');
  });
});

describe('round-trip conversions', () => {
  it('ticks <-> per-unit minor round-trips for every tick value', () => {
    for (const tv of [1, 5, 10, 25, 10_000]) {
      const tickValue = unwrap(tickValueMinor(tv));
      for (const t of [1, 7, 9_995, 10_000, 99_999]) {
        const minor = unwrap(ticksToMinor(unwrap(priceTicks(t)), tickValue));
        expect(unwrap(minorToTicks(minor, tickValue))).toBe(t);
      }
    }
  });

  it('rejects an off-grid per-unit price when converting back to ticks', () => {
    expect(code(minorToTicks(1_003, unwrap(tickValueMinor(5))))).toBe('OFF_TICK_PRICE');
    expect(code(minorToTicks(0, unwrap(tickValueMinor(5))))).toBe('INVALID_PRICE');
  });

  it.each([
    [990_100, 2, '9901.00'],
    [-5, 2, '-0.05'],
    [0, 2, '0.00'],
    [123, 0, '123'],
    [1_000_000, 3, '1000.000'],
    [LIMITS.maxAbsCashMinor, 2, '1000000000000.00'],
  ])('formats %d minor with %d digits as %s and parses it back', (minor, digits, text) => {
    expect(formatMinor(minor as CashMinor, digits)).toBe(text);
    expect(unwrap(parseMinor(text, digits))).toBe(minor);
  });

  it('parses without floating-point error and rejects ambiguous input', () => {
    expect(unwrap(parseMinor('100.05'))).toBe(10_005);
    expect(unwrap(parseMinor('0.1'))).toBe(10);
    expect(unwrap(parseMinor(' 7 '))).toBe(700);
    for (const bad of ['1.005', '1,00', '1e3', '', '-', '.5', '1.', 'abc']) {
      expect(code(parseMinor(bad))).toBe('INVALID_AMOUNT');
    }
    expect(code(parseMinor('9999999999999999'))).toBe('NUMERIC_OVERFLOW');
  });

  it('round-trips a sweep of signed values exactly', () => {
    for (let n = -2_000; n <= 2_000; n += 7) {
      expect(unwrap(parseMinor(formatMinor(n as CashMinor, 2), 2))).toBe(n);
    }
  });

  it('rejects an invalid formatting precision', () => {
    expect(() => formatMinor(1 as CashMinor, 7)).toThrow(RangeError);
  });
});
