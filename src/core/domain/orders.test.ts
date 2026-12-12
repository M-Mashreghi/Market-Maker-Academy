import { describe, expect, it } from 'vitest';
import { DOMAIN_ERROR_MESSAGES } from '../types';
import { makeLimitOrder, makeMarketOrder } from './factories';
import {
  DEFAULT_INSTRUMENT_RULES,
  acceptOrder,
  instrumentRules,
  oppositeSide,
  parseOrderKind,
  parseSide,
  validateOrderRequest,
  validatePrice,
  validateQuantity,
  withOrderChanges,
  type InstrumentRules,
} from './orders';
import { unwrap } from './result';
import { eventSeq, virtualTimeMs } from './units';

const code = (r: { ok: boolean; rejection?: { code: string } }) => (r.ok ? 'ok' : r.rejection?.code);

const nickelRules: InstrumentRules = unwrap(
  instrumentRules({ priceIncrementTicks: 5, minPriceTicks: 5, maxPriceTicks: 20_000, lotSize: 10, minQuantity: 10, maxQuantity: 1_000 }),
);

const validLimit = { kind: 'limit', id: 'o1', actorId: 'player', side: 'buy', priceTicks: 10_000, quantity: 20 };

describe('sides and kinds', () => {
  it('parses buy/sell and limit/market only', () => {
    expect(parseSide('buy')).toEqual({ ok: true, value: 'buy' });
    expect(oppositeSide('buy')).toBe('sell');
    expect(oppositeSide('sell')).toBe('buy');
    for (const bad of ['BUY', 'bid', '', null, 1]) expect(code(parseSide(bad))).toBe('INVALID_SIDE');
    expect(code(parseOrderKind('stop'))).toBe('INVALID_ORDER_KIND');
  });
});

describe('instrument rules', () => {
  it('accepts on-grid prices and lot-multiple sizes', () => {
    expect(validatePrice(nickelRules, 10_005)).toEqual({ ok: true, value: 10_005 });
    expect(validateQuantity(nickelRules, 30)).toEqual({ ok: true, value: 30 });
  });

  it('rejects off-tick, out-of-range and fractional prices', () => {
    expect(code(validatePrice(nickelRules, 10_003))).toBe('OFF_TICK_PRICE');
    expect(code(validatePrice(nickelRules, 100.5))).toBe('OFF_TICK_PRICE');
    expect(code(validatePrice(nickelRules, 20_005))).toBe('INVALID_PRICE');
    expect(code(validatePrice(nickelRules, -5))).toBe('INVALID_PRICE');
  });

  it('rejects negative, zero, non-lot and oversized quantities', () => {
    for (const bad of [-10, 0, 15, 1_010, 2.5]) expect(code(validateQuantity(nickelRules, bad))).toBe('INVALID_QUANTITY');
  });

  it('rejects inconsistent rules', () => {
    expect(code(instrumentRules({ ...DEFAULT_INSTRUMENT_RULES, minPriceTicks: 10, maxPriceTicks: 5 }))).toBe('INVALID_PRICE');
    expect(code(instrumentRules({ ...DEFAULT_INSTRUMENT_RULES, priceIncrementTicks: 0 }))).toBe('INVALID_PRICE');
    expect(code(instrumentRules({ ...DEFAULT_INSTRUMENT_RULES, lotSize: 10, minQuantity: 15 }))).toBe('INVALID_QUANTITY');
    expect(code(instrumentRules({ ...DEFAULT_INSTRUMENT_RULES, minQuantity: 0 }))).toBe('INVALID_QUANTITY');
  });
});

describe('validateOrderRequest', () => {
  it('accepts valid limit and market requests and returns frozen specs', () => {
    const limit = unwrap(validateOrderRequest(nickelRules, validLimit));
    expect(limit).toEqual(validLimit);
    expect(Object.isFrozen(limit)).toBe(true);
    const market = unwrap(validateOrderRequest(nickelRules, { kind: 'market', id: 'm', actorId: 'bot-1', side: 'sell', quantity: 10 }));
    expect(market.kind).toBe('market');
  });

  it.each([
    [{ ...validLimit, quantity: -20 }, 'INVALID_QUANTITY'],
    [{ ...validLimit, priceTicks: 10_002 }, 'OFF_TICK_PRICE'],
    [{ ...validLimit, side: 'hold' }, 'INVALID_SIDE'],
    [{ ...validLimit, kind: 'iceberg' }, 'INVALID_ORDER_KIND'],
    [{ ...validLimit, id: '' }, 'INVALID_ID'],
    [{ ...validLimit, actorId: 'a b' }, 'INVALID_ID'],
    [{ ...validLimit, priceTicks: undefined }, 'INVALID_PRICE'],
    [{ kind: 'market', id: 'm', actorId: 'p', side: 'buy', quantity: 10, priceTicks: 100 }, 'INVALID_PRICE'],
    [null, 'INVALID_ORDER_KIND'],
    ['limit buy 10', 'INVALID_ORDER_KIND'],
  ])('rejects %j with %s and a safe English message', (raw, expected) => {
    const result = validateOrderRequest(nickelRules, raw);
    expect(code(result)).toBe(expected);
    if (!result.ok) expect(result.rejection.message).toBe(DOMAIN_ERROR_MESSAGES[result.rejection.code]);
  });

  it('reports the first failing check in a fixed order (side before quantity before price)', () => {
    expect(code(validateOrderRequest(nickelRules, { ...validLimit, side: 'x', quantity: -1, priceTicks: 3 }))).toBe('INVALID_SIDE');
    expect(code(validateOrderRequest(nickelRules, { ...validLimit, quantity: -1, priceTicks: 3 }))).toBe('INVALID_QUANTITY');
  });
});

describe('immutable order snapshots', () => {
  it('acceptOrder stamps sequence and time and freezes the order', () => {
    const spec = unwrap(validateOrderRequest(nickelRules, validLimit));
    const order = acceptOrder(spec, unwrap(eventSeq(7)), unwrap(virtualTimeMs(1_500)));
    expect(order).toMatchObject({ arrivalSeq: 7, acceptedAt: 1_500, remaining: 20, status: 'active', kind: 'limit' });
    expect(Object.isFrozen(order)).toBe(true);
    expect(() => {
      (order as { remaining: number }).remaining = 0;
    }).toThrow(TypeError);
  });

  it('withOrderChanges returns a new snapshot and leaves the original untouched', () => {
    const order = makeLimitOrder({ quantity: 5 });
    const filled = withOrderChanges(order, { remaining: 0, status: 'filled' });
    expect(order.remaining).toBe(5);
    expect(order.status).toBe('active');
    expect(filled).toMatchObject({ remaining: 0, status: 'filled', id: order.id });
    expect(Object.isFrozen(filled)).toBe(true);
  });

  it('factories build valid defaults and refuse invalid overrides', () => {
    expect(makeLimitOrder()).toMatchObject({ kind: 'limit', side: 'buy', priceTicks: 10_000, quantity: 1 });
    expect(makeMarketOrder({ side: 'buy', quantity: 3 })).toMatchObject({ kind: 'market', side: 'buy', remaining: 3 });
    expect(() => makeLimitOrder({ quantity: -1 })).toThrow(/INVALID_QUANTITY/);
    expect(() => makeLimitOrder({ priceTicks: 10_003, rules: nickelRules, quantity: 10 })).toThrow(/OFF_TICK_PRICE/);
  });
});
