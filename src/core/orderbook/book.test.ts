import { describe, expect, it } from 'vitest';
import fifoGolden from '../../../examples/fixtures/fifo-golden.json';
import fifoLimitBuy from '../../../examples/fixtures/fifo-limit-buy.json';
import { makeLimitOrder, makeMarketOrder } from '../domain/factories';
import { acceptOrder, DEFAULT_INSTRUMENT_RULES, validateOrderRequest } from '../domain/orders';
import { unwrap } from '../domain/result';
import { eventSeq, virtualTimeMs } from '../domain/units';
import { createPrng, nextIntBelow, type PrngState } from '../engine/prng';
import type { ActorId, Order, OrderId, Side } from '../types';
import { EMPTY_BOOK, bestAsk, bestBid, cancelOrder, checkBookInvariants, depth, findOrder, submitOrder, type OrderBook } from './book';

const code = (r: { ok: boolean; rejection?: { code: string } }) => (r.ok ? 'ok' : r.rejection?.code);

function place(book: OrderBook, ...orders: Order[]): OrderBook {
  for (const order of orders) {
    book = unwrap(submitOrder(book, order)).book;
    expect(checkBookInvariants(book)).toEqual([]);
  }
  return book;
}

interface FixtureOrder { orderId: string; side: string; priceTicks: number; quantity: number; arrivalSeq: number }

function bookFromFixture(rows: readonly FixtureOrder[]): OrderBook {
  const sorted = [...rows].sort((a, b) => a.arrivalSeq - b.arrivalSeq);
  return place(EMPTY_BOOK, ...sorted.map((r) => makeLimitOrder({ id: r.orderId, actorId: `maker-${r.orderId}`, side: r.side as Side, priceTicks: r.priceTicks, quantity: r.quantity, arrivalSeq: r.arrivalSeq })));
}

function remainingOf(book: OrderBook, side: Side) {
  return (side === 'buy' ? book.bids : book.asks).flatMap((l) => l.orders.map((o) => ({ orderId: o.id, quantity: o.remaining })));
}

describe('golden FIFO fixtures', () => {
  it('fifo-golden: market sell 4 takes A (2) then B (2), leaving B with 1', () => {
    const book = bookFromFixture(fifoGolden.book);
    const incoming = makeMarketOrder({ id: 'T', side: 'sell', quantity: fifoGolden.incoming.quantity, arrivalSeq: 10 });
    const out = unwrap(submitOrder(book, incoming));
    expect(out.executions.map((e) => ({ restingOrderId: e.makerOrderId, quantity: e.quantity, priceTicks: e.priceTicks }))).toEqual(fifoGolden.expectedFills);
    expect(remainingOf(out.book, 'buy')).toEqual(fifoGolden.expectedRemaining);
    expect(out.order.status).toBe('filled');
  });

  it('fifo-limit-buy: limit buy sweeps asks in price-time order and stops at its limit', () => {
    const book = bookFromFixture(fifoLimitBuy.book);
    const { incoming } = fifoLimitBuy;
    const out = unwrap(submitOrder(book, makeLimitOrder({ id: 'T', actorId: 'taker', side: 'buy', priceTicks: incoming.limitTicks, quantity: incoming.quantity, arrivalSeq: 10 })));
    expect(out.executions.map((e) => ({ restingOrderId: e.makerOrderId, quantity: e.quantity, priceTicks: e.priceTicks }))).toEqual(fifoLimitBuy.expectedFills);
    expect(remainingOf(out.book, 'sell')).toEqual(fifoLimitBuy.expectedRemaining);
    // The 2-unit remainder rests at its own limit and becomes the best bid.
    expect(out.restedQuantity).toBe(2);
    expect(out.order).toMatchObject({ status: 'partially_filled', remaining: 2 });
    expect(bestBid(out.book)).toBe(10_010);
    expect(bestAsk(out.book)).toBe(10_020);
    expect(checkBookInvariants(out.book)).toEqual([]);
  });
});

describe('matching rules', () => {
  const askA = makeLimitOrder({ id: 'askA', actorId: 'm1', side: 'sell', priceTicks: 101, quantity: 5, arrivalSeq: 1 });
  const askB = makeLimitOrder({ id: 'askB', actorId: 'm2', side: 'sell', priceTicks: 101, quantity: 5, arrivalSeq: 2 });
  const askC = makeLimitOrder({ id: 'askC', actorId: 'm3', side: 'sell', priceTicks: 103, quantity: 5, arrivalSeq: 3 });
  const bidA = makeLimitOrder({ id: 'bidA', actorId: 'm4', side: 'buy', priceTicks: 99, quantity: 4, arrivalSeq: 4 });

  it('a non-crossing limit order rests without trading', () => {
    const book = place(EMPTY_BOOK, askA, bidA);
    expect(bestBid(book)).toBe(99);
    expect(bestAsk(book)).toBe(101);
    expect(depth(book, 'sell')).toEqual([{ priceTicks: 101, quantity: 5, orderCount: 1 }]);
  });

  it('trades at the resting price, not the aggressive limit price', () => {
    const book = place(EMPTY_BOOK, askA);
    const out = unwrap(submitOrder(book, makeLimitOrder({ id: 't', actorId: 'p', side: 'buy', priceTicks: 150, quantity: 2, arrivalSeq: 9 })));
    expect(out.executions).toHaveLength(1);
    expect(out.executions[0]).toMatchObject({ priceTicks: 101, quantity: 2, makerRemaining: 3, aggressorSide: 'buy' });
    expect(findOrder(out.book, 'askA' as OrderId)).toMatchObject({ remaining: 3, status: 'partially_filled' });
  });

  it('sweeps multiple levels best price first and FIFO within a level', () => {
    const book = place(EMPTY_BOOK, askC, askA, askB);
    const out = unwrap(submitOrder(book, makeMarketOrder({ id: 't', actorId: 'p', side: 'buy', quantity: 12, arrivalSeq: 9 })));
    expect(out.executions.map((e) => [e.makerOrderId, e.priceTicks, e.quantity])).toEqual([
      ['askA', 101, 5],
      ['askB', 101, 5],
      ['askC', 103, 2],
    ]);
    expect(depth(out.book, 'sell')).toEqual([{ priceTicks: 103, quantity: 3, orderCount: 1 }]);
  });

  it('a market order remainder expires and never rests', () => {
    const book = place(EMPTY_BOOK, askA);
    const out = unwrap(submitOrder(book, makeMarketOrder({ id: 't', actorId: 'p', side: 'buy', quantity: 8, arrivalSeq: 9 })));
    expect(out.expiredQuantity).toBe(3);
    expect(out.order).toMatchObject({ status: 'expired', remaining: 0 });
    expect(out.book.bids).toEqual([]);
    expect(out.book.asks).toEqual([]);
    const empty = unwrap(submitOrder(EMPTY_BOOK, makeMarketOrder({ id: 'u', quantity: 4 })));
    expect(empty).toMatchObject({ expiredQuantity: 4, executions: [] });
  });

  it('a later order at the same price queues behind earlier ones (no queue jumping)', () => {
    let book = place(EMPTY_BOOK, askA, askB);
    book = unwrap(cancelOrder(book, 'askA' as OrderId, 'm1' as ActorId)).book;
    const askD = makeLimitOrder({ id: 'askD', actorId: 'm5', side: 'sell', priceTicks: 101, quantity: 1, arrivalSeq: 7 });
    book = place(book, askD);
    expect(book.asks[0]?.orders.map((o) => o.id)).toEqual(['askB', 'askD']);
  });
});

describe('cancel', () => {
  const ask = makeLimitOrder({ id: 'a1', actorId: 'm1', side: 'sell', priceTicks: 101, quantity: 5, arrivalSeq: 1 });

  it('removes the order, reports the canceled size and the order can never fill', () => {
    const book = place(EMPTY_BOOK, ask);
    const out = unwrap(cancelOrder(book, 'a1' as OrderId, 'm1' as ActorId));
    expect(out).toMatchObject({ canceledQuantity: 5, order: { status: 'canceled', remaining: 0 } });
    expect(out.book.asks).toEqual([]);
    const after = unwrap(submitOrder(out.book, makeMarketOrder({ id: 't', side: 'buy', quantity: 5 })));
    expect(after.executions).toEqual([]);
    expect(code(cancelOrder(out.book, 'a1' as OrderId, 'm1' as ActorId))).toBe('UNKNOWN_ORDER');
  });

  it('cancels the remainder of a partially filled order', () => {
    let book = place(EMPTY_BOOK, ask);
    book = unwrap(submitOrder(book, makeMarketOrder({ id: 't', side: 'buy', quantity: 2 }))).book;
    expect(unwrap(cancelOrder(book, 'a1' as OrderId, 'm1' as ActorId)).canceledQuantity).toBe(3);
  });

  it('rejects canceling someone else’s order without changing the book', () => {
    const book = place(EMPTY_BOOK, ask);
    expect(code(cancelOrder(book, 'a1' as OrderId, 'intruder' as ActorId))).toBe('NOT_ORDER_OWNER');
    expect(findOrder(book, 'a1' as OrderId)).toMatchObject({ remaining: 5 });
  });
});

describe('rejections leave the book unchanged', () => {
  it('rejects a duplicate active id', () => {
    const book = place(EMPTY_BOOK, makeLimitOrder({ id: 'x', side: 'buy', priceTicks: 90 }));
    const before = JSON.stringify(book);
    expect(code(submitOrder(book, makeLimitOrder({ id: 'x', side: 'buy', priceTicks: 91, arrivalSeq: 2 })))).toBe('DUPLICATE_ORDER_ID');
    expect(JSON.stringify(book)).toBe(before);
  });

  it('self-trade policy: rejects the whole incoming order if it would hit its own resting order', () => {
    const other = makeLimitOrder({ id: 'o', actorId: 'm1', side: 'sell', priceTicks: 100, quantity: 1, arrivalSeq: 1 });
    const own = makeLimitOrder({ id: 'own', actorId: 'player', side: 'sell', priceTicks: 101, quantity: 1, arrivalSeq: 2 });
    const book = place(EMPTY_BOOK, other, own);
    const before = JSON.stringify(book);
    const result = submitOrder(book, makeMarketOrder({ id: 't', actorId: 'player', side: 'buy', quantity: 2, arrivalSeq: 3 }));
    expect(code(result)).toBe('SELF_TRADE');
    expect(JSON.stringify(book)).toBe(before);
    // Not reaching its own order is fine.
    expect(code(submitOrder(book, makeMarketOrder({ id: 't2', actorId: 'player', side: 'buy', quantity: 1, arrivalSeq: 3 })))).toBe('ok');
  });

  it('refuses orders that are not fresh acceptances (programming error)', () => {
    const order = makeLimitOrder();
    expect(() => submitOrder(EMPTY_BOOK, { ...order, remaining: 0 } as Order)).toThrow(/freshly accepted/);
  });

  it('inputs are frozen and never mutated', () => {
    const book = place(EMPTY_BOOK, makeLimitOrder({ id: 'r', side: 'sell', priceTicks: 100, quantity: 3 }));
    expect(Object.isFrozen(book) && Object.isFrozen(book.asks) && Object.isFrozen(book.asks[0]?.orders)).toBe(true);
    unwrap(submitOrder(book, makeMarketOrder({ id: 't', side: 'buy', quantity: 2 })));
    expect(findOrder(book, 'r' as OrderId)?.remaining).toBe(3);
  });
});

describe('invariant checker', () => {
  it('detects a crossed book, bad sorting and bad quantities', () => {
    const bid = makeLimitOrder({ id: 'b', side: 'buy', priceTicks: 105 });
    const ask = makeLimitOrder({ id: 'a', side: 'sell', priceTicks: 100, arrivalSeq: 2 });
    const crossed: OrderBook = { bids: [{ priceTicks: bid.priceTicks, orders: [bid] }], asks: [{ priceTicks: ask.priceTicks, orders: [ask] }] };
    expect(checkBookInvariants(crossed)).toContain('crossed book: best bid 105 >= best ask 100');
    const negative: OrderBook = { bids: [{ priceTicks: bid.priceTicks, orders: [{ ...bid, remaining: -1 }] }], asks: [] };
    expect(checkBookInvariants(negative)[0]).toMatch(/invalid remaining -1/);
  });
});

describe('randomized trace (seeded, reproducible)', () => {
  it('keeps invariants and conserves quantity over 2,000 random actions', () => {
    let rng: PrngState = unwrap(createPrng('orderbook-property-1'));
    const draw = (n: number) => {
      const d = nextIntBelow(rng, n);
      rng = d.state;
      return d.value;
    };
    let book = EMPTY_BOOK;
    let seq = 0;
    let submitted = 0;
    let executed = 0;
    let expired = 0;
    let canceled = 0;
    for (let i = 0; i < 2_000; i += 1) {
      const resting = [...book.bids, ...book.asks].flatMap((l) => l.orders);
      if (draw(5) === 0 && resting.length > 0) {
        const target = resting[draw(resting.length)];
        if (target) {
          const out = unwrap(cancelOrder(book, target.id, target.actorId));
          canceled += out.canceledQuantity;
          book = out.book;
          expect(checkBookInvariants(book)).toEqual([]);
        }
        continue;
      }
      const isMarket = draw(4) === 0;
      const raw = {
        kind: isMarket ? 'market' : 'limit',
        id: `o${i}`,
        actorId: `a${draw(6)}`,
        side: draw(2) === 0 ? 'buy' : 'sell',
        quantity: 1 + draw(9),
        ...(isMarket ? {} : { priceTicks: 95 + draw(11) }),
      };
      seq += 1;
      const order = acceptOrder(unwrap(validateOrderRequest(DEFAULT_INSTRUMENT_RULES, raw)), unwrap(eventSeq(seq)), unwrap(virtualTimeMs(i)));
      const result = submitOrder(book, order);
      if (!result.ok) {
        expect(result.rejection.code).toBe('SELF_TRADE');
        continue;
      }
      submitted += order.quantity;
      for (const e of result.value.executions) {
        expect(e.quantity).toBeGreaterThan(0);
        expect(e.makerActorId).not.toBe(e.takerActorId);
        // Execution price is the maker's price and within the taker's limit.
        if (order.kind === 'limit') expect(order.side === 'buy' ? e.priceTicks <= order.priceTicks : e.priceTicks >= order.priceTicks).toBe(true);
        executed += e.quantity;
      }
      expired += result.value.expiredQuantity;
      book = result.value.book;
      expect(checkBookInvariants(book)).toEqual([]);
    }
    const restingNow = [...book.bids, ...book.asks].flatMap((l) => l.orders).reduce((s, o) => s + o.remaining, 0);
    // Every submitted unit is either still resting, canceled, expired, or was on one side of an execution (taker side counted once, maker side once).
    expect(submitted).toBe(restingNow + canceled + expired + 2 * executed);
    expect(executed).toBeGreaterThan(0);
  });
});
