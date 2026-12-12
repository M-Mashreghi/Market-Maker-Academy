import { describe, expect, it } from 'vitest';
import scenarioS01 from '../../../examples/scenario-S01.json';
import { makeLimitOrder } from '../domain/factories';
import { DEFAULT_INSTRUMENT_RULES, validateOrderRequest, type OrderSpec } from '../domain/orders';
import { unwrap } from '../domain/result';
import { basisPoints } from '../domain/units';
import { EMPTY_BOOK, submitOrder, type OrderBook } from '../orderbook/book';
import { ZERO_FEES } from '../portfolio/ledger';
import type { ActorId, CashMinor, Portfolio, Position, TickValueMinor } from '../types';
import {
  NO_EXPOSURE,
  cancelAllForActor,
  checkOrderRisk,
  checkQuoteRisk,
  exposureOf,
  limitBuyReservation,
  marketBuyWorstCost,
  riskPolicyFromScenario,
  withReservations,
  type RiskPolicy,
} from './risk';

const code = (r: { ok: boolean; rejection?: { code: string } }) => (r.ok ? 'ok' : r.rejection?.code);
const P = 'player' as ActorId;
const policy: RiskPolicy = { maxAbsInventory: 25, shortAllowed: false, fees: ZERO_FEES, tickValueMinor: 1 as TickValueMinor };
const account = (cash: number, position: number): Portfolio => ({ cashMinor: cash as CashMinor, position: position as Position, reservedCashMinor: 0 as CashMinor, reservedPosition: 0, feesPaidMinor: 0 as CashMinor });
const spec = (raw: Record<string, unknown>): OrderSpec => unwrap(validateOrderRequest(DEFAULT_INSTRUMENT_RULES, { id: 'n1', actorId: 'player', kind: 'limit', ...raw }));
const buy = (qty: number, price: number) => spec({ side: 'buy', quantity: qty, priceTicks: price });
const sell = (qty: number, price: number) => spec({ side: 'sell', quantity: qty, priceTicks: price });

describe('no-leverage cash checks (exact boundaries)', () => {
  it('accepts a buy whose cost equals free cash and rejects one minor unit more', () => {
    expect(unwrap(checkOrderRisk(account(10_000, 0), NO_EXPOSURE, EMPTY_BOOK, P, buy(1, 10_000), policy))).toBe(10_000);
    expect(code(checkOrderRisk(account(9_999, 0), NO_EXPOSURE, EMPTY_BOOK, P, buy(1, 10_000), policy))).toBe('INSUFFICIENT_CASH');
  });

  it('includes the worst-case fee (higher of maker/taker, rounded up) in the reservation', () => {
    const fees = { makerBps: unwrap(basisPoints(5)), takerBps: unwrap(basisPoints(10)) };
    const withFees: RiskPolicy = { ...policy, fees };
    // 10_000 notional at 10 bps = 10 fee.
    expect(unwrap(limitBuyReservation(1 as never, 10_000 as never, withFees))).toBe(10_010);
    expect(code(checkOrderRisk(account(10_009, 0), NO_EXPOSURE, EMPTY_BOOK, P, buy(1, 10_000), withFees))).toBe('INSUFFICIENT_CASH');
    expect(code(checkOrderRisk(account(10_010, 0), NO_EXPOSURE, EMPTY_BOOK, P, buy(1, 10_000), withFees))).toBe('ok');
  });

  it('counts cash already reserved by resting bids', () => {
    let book = EMPTY_BOOK;
    book = unwrap(submitOrder(book, makeLimitOrder({ id: 'r1', actorId: 'player', side: 'buy', priceTicks: 9_000, quantity: 1 }))).book;
    const exposure = unwrap(exposureOf(book, P, policy));
    expect(exposure).toMatchObject({ reservedCashMinor: 9_000, restingBuyQuantity: 1 });
    expect(code(checkOrderRisk(account(19_000, 0), exposure, book, P, buy(1, 10_000), policy))).toBe('ok');
    expect(code(checkOrderRisk(account(18_999, 0), exposure, book, P, buy(1, 10_000), policy))).toBe('INSUFFICIENT_CASH');
  });

  it('prices a market buy by walking other actors’ asks with per-fill taker fees', () => {
    let book: OrderBook = EMPTY_BOOK;
    book = unwrap(submitOrder(book, makeLimitOrder({ id: 'a1', actorId: 'm1', side: 'sell', priceTicks: 100, quantity: 2, arrivalSeq: 1 }))).book;
    book = unwrap(submitOrder(book, makeLimitOrder({ id: 'a2', actorId: 'm2', side: 'sell', priceTicks: 105, quantity: 5, arrivalSeq: 2 }))).book;
    const fees = { makerBps: unwrap(basisPoints(0)), takerBps: unwrap(basisPoints(100)) };
    // 2*100 (fee 2) + 3*105 = 315 (fee ceil(3.15) = 4) => 521
    expect(unwrap(marketBuyWorstCost(book, P, 5, { ...policy, fees }))).toBe(521);
    const market = spec({ kind: 'market', side: 'buy', quantity: 5, priceTicks: undefined });
    expect(code(checkOrderRisk(account(520, 0), NO_EXPOSURE, book, P, market, { ...policy, fees }))).toBe('INSUFFICIENT_CASH');
    expect(code(checkOrderRisk(account(521, 0), NO_EXPOSURE, book, P, market, { ...policy, fees }))).toBe('ok');
    // Only available liquidity counts; the unfilled rest of a market order expires.
    expect(unwrap(marketBuyWorstCost(book, P, 100, policy))).toBe(2 * 100 + 5 * 105);
  });
});

describe('inventory and position limits (exact boundaries)', () => {
  it('max absolute inventory: position + resting buys + new buy may equal the limit but not exceed it', () => {
    expect(code(checkOrderRisk(account(10_000_000, 20), NO_EXPOSURE, EMPTY_BOOK, P, buy(5, 100), policy))).toBe('ok');
    expect(code(checkOrderRisk(account(10_000_000, 20), NO_EXPOSURE, EMPTY_BOOK, P, buy(6, 100), policy))).toBe('POSITION_LIMIT');
    expect(code(checkOrderRisk(account(10_000_000, 20), { ...NO_EXPOSURE, restingBuyQuantity: 1 }, EMPTY_BOOK, P, buy(5, 100), policy))).toBe('POSITION_LIMIT');
  });

  it('no shorts by default: sells must be covered by free inventory', () => {
    expect(code(checkOrderRisk(account(0, 10), NO_EXPOSURE, EMPTY_BOOK, P, sell(10, 100), policy))).toBe('ok');
    expect(code(checkOrderRisk(account(0, 10), NO_EXPOSURE, EMPTY_BOOK, P, sell(11, 100), policy))).toBe('INSUFFICIENT_INVENTORY');
    expect(code(checkOrderRisk(account(0, 10), { ...NO_EXPOSURE, restingSellQuantity: 4, reservedPosition: 4 }, EMPTY_BOOK, P, sell(7, 100), policy))).toBe('INSUFFICIENT_INVENTORY');
  });

  it('with shorts allowed, the worst-case short is bounded by the limit', () => {
    const shorts = { ...policy, shortAllowed: true };
    expect(code(checkOrderRisk(account(0, 0), NO_EXPOSURE, EMPTY_BOOK, P, sell(25, 100), shorts))).toBe('ok');
    expect(code(checkOrderRisk(account(0, 0), NO_EXPOSURE, EMPTY_BOOK, P, sell(26, 100), shorts))).toBe('POSITION_LIMIT');
  });

  it('checks the position limit before cash (deterministic reason)', () => {
    expect(code(checkOrderRisk(account(0, 25), NO_EXPOSURE, EMPTY_BOOK, P, buy(1, 100), policy))).toBe('POSITION_LIMIT');
  });
});

describe('two-sided quotes (simultaneous worst case)', () => {
  it('accepts a covered quote and reports the combined exposure', () => {
    const r = unwrap(checkQuoteRisk(account(10_000, 5), NO_EXPOSURE, EMPTY_BOOK, P, { bid: buy(5, 99), ask: sell(5, 101) }, policy));
    expect(r).toMatchObject({ reservedCashMinor: 495, restingBuyQuantity: 5, restingSellQuantity: 5, reservedPosition: 5 });
  });

  it('rejects crossed or locked quotes', () => {
    expect(code(checkQuoteRisk(account(10_000, 5), NO_EXPOSURE, EMPTY_BOOK, P, { bid: buy(1, 101), ask: sell(1, 101) }, policy))).toBe('CROSSED_QUOTE');
    expect(code(checkQuoteRisk(account(10_000, 5), NO_EXPOSURE, EMPTY_BOOK, P, { bid: buy(1, 102), ask: sell(1, 101) }, policy))).toBe('CROSSED_QUOTE');
  });

  it('does not let the bid fund the ask: each side must be covered alone', () => {
    // No inventory: the ask is uncovered even though the bid would buy 5 if it filled first.
    expect(code(checkQuoteRisk(account(10_000, 0), NO_EXPOSURE, EMPTY_BOOK, P, { bid: buy(5, 99), ask: sell(5, 101) }, policy))).toBe('INSUFFICIENT_INVENTORY');
    expect(code(checkQuoteRisk(account(10_000, 0), NO_EXPOSURE, EMPTY_BOOK, P, { bid: buy(5, 99), ask: null }, policy))).toBe('ok');
  });

  it('rejects sides placed on the wrong side of the quote', () => {
    expect(code(checkQuoteRisk(account(10_000, 5), NO_EXPOSURE, EMPTY_BOOK, P, { bid: sell(1, 99), ask: null }, policy))).toBe('INVALID_SIDE');
  });
});

describe('purity, reservations view and session end', () => {
  it('rejected checks never mutate inputs', () => {
    const acct = account(100, 0);
    let book = EMPTY_BOOK;
    book = unwrap(submitOrder(book, makeLimitOrder({ id: 'r', actorId: 'player', side: 'buy', priceTicks: 50, quantity: 1 }))).book;
    const before = JSON.stringify({ acct, book });
    const exposure = unwrap(exposureOf(book, P, policy));
    expect(code(checkQuoteRisk(acct, exposure, book, P, { bid: buy(2, 60), ask: sell(1, 70) }, policy))).not.toBe('ok');
    expect(JSON.stringify({ acct, book })).toBe(before);
    expect(Object.isFrozen(exposure)).toBe(true);
  });

  it('withReservations fills the portfolio reservation fields from the derived exposure', () => {
    expect(withReservations(account(1_000, 3), { ...NO_EXPOSURE, reservedCashMinor: 400, reservedPosition: 2 })).toMatchObject({ reservedCashMinor: 400, reservedPosition: 2, cashMinor: 1_000 });
  });

  it('session end cancels all of an actor’s resting orders and releases reservations, leaving others', () => {
    let book = EMPTY_BOOK;
    book = unwrap(submitOrder(book, makeLimitOrder({ id: 'p1', actorId: 'player', side: 'buy', priceTicks: 99, quantity: 2, arrivalSeq: 1 }))).book;
    book = unwrap(submitOrder(book, makeLimitOrder({ id: 'p2', actorId: 'player', side: 'sell', priceTicks: 101, quantity: 3, arrivalSeq: 2 }))).book;
    book = unwrap(submitOrder(book, makeLimitOrder({ id: 'o1', actorId: 'bot', side: 'sell', priceTicks: 102, quantity: 1, arrivalSeq: 3 }))).book;
    const out = cancelAllForActor(book, P);
    expect(out.canceled.map((o) => [o.id, o.status])).toEqual([['p1', 'canceled'], ['p2', 'canceled']]);
    expect(unwrap(exposureOf(out.book, P, policy))).toEqual(NO_EXPOSURE);
    expect(out.book.asks.flatMap((l) => l.orders.map((o) => o.id))).toEqual(['o1']);
  });

  it('builds the policy from the S01 scenario (no shorts, limit 25)', () => {
    expect(riskPolicyFromScenario(scenarioS01, ZERO_FEES)).toMatchObject({ maxAbsInventory: 25, shortAllowed: false, tickValueMinor: 1 });
  });
});
