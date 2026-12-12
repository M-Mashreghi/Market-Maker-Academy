/** Per-order worst-case reservations (TASK-1.10.1). */
import { describe, expect, it } from 'vitest';
import { makeLimitOrder, makeMarketOrder } from '../domain/factories';
import { unwrap } from '../domain/result';
import { basisPoints } from '../domain/units';
import { EMPTY_BOOK, cancelOrder, submitOrder, type OrderBook } from '../orderbook/book';
import { ZERO_FEES } from '../portfolio/ledger';
import type { ActorId, OrderId, TickValueMinor } from '../types';
import { exposureOf, orderReservations, type RiskPolicy } from './risk';

const P = 'player' as ActorId;
const policy: RiskPolicy = { maxAbsInventory: 100, shortAllowed: false, fees: ZERO_FEES, tickValueMinor: 3 as TickValueMinor };
const withFees: RiskPolicy = { ...policy, fees: { makerBps: unwrap(basisPoints(7)), takerBps: unwrap(basisPoints(25)) } };

let seq = 0;
function place(book: OrderBook, actor: string, side: 'buy' | 'sell', price: number, qty: number, id?: string): OrderBook {
  seq += 1;
  return unwrap(submitOrder(book, makeLimitOrder({ id: id ?? `o${seq}`, actorId: actor, side, priceTicks: price, quantity: qty, arrivalSeq: seq }))).book;
}

describe('orderReservations', () => {
  const book = place(place(place(place(EMPTY_BOOK, 'player', 'buy', 100, 4, 'b1'), 'player', 'buy', 98, 2, 'b2'), 'player', 'sell', 110, 5, 's1'), 'agent', 'buy', 99, 9, 'x');

  it('lists each of the actor resting orders with its own worst case, and only those', () => {
    const per = unwrap(orderReservations(book, P, policy));
    expect(per.map((r) => [r.orderId, r.side, r.remaining, r.reservedCashMinor, r.reservedQuantity])).toEqual([
      ['b1', 'buy', 4, 4 * 100 * 3, 0],
      ['b2', 'buy', 2, 2 * 98 * 3, 0],
      ['s1', 'sell', 5, 0, 5],
    ]);
  });

  it('sums exactly to the actor exposure', () => {
    const per = unwrap(orderReservations(book, P, withFees));
    const exposure = unwrap(exposureOf(book, P, withFees));
    expect(exposure.reservedCashMinor).toBe(per.reduce((n, r) => n + r.reservedCashMinor, 0));
    expect(exposure.reservedPosition).toBe(per.reduce((n, r) => n + r.reservedQuantity, 0));
    expect(exposure.restingBuyQuantity).toBe(6);
    expect(exposure.restingSellQuantity).toBe(5);
  });

  it('adds the fee at the higher of the maker and taker rates, rounded up, per order', () => {
    const per = unwrap(orderReservations(book, P, withFees));
    // b1: 1_200 notional at 25 bps = 3; b2: 588 at 25 bps = 1.47 -> 2.
    expect(per[0]?.reservedCashMinor).toBe(1_200 + 3);
    expect(per[1]?.reservedCashMinor).toBe(588 + 2);
  });

  it('reserves only the open remainder of a partially filled order', () => {
    seq += 1;
    const partial = unwrap(submitOrder(book, makeMarketOrder({ id: 'm', actorId: 'agent', side: 'sell', quantity: 3, arrivalSeq: seq }))).book;
    const b1 = unwrap(orderReservations(partial, P, policy)).find((r) => r.orderId === 'b1');
    expect(b1?.remaining).toBe(1);
    expect(b1?.reservedCashMinor).toBe(100 * 3);
  });

  it('drops a canceled order and leaves the others unchanged', () => {
    const after = unwrap(cancelOrder(book, 'b2' as OrderId, P)).book;
    expect(unwrap(orderReservations(after, P, policy)).map((r) => r.orderId)).toEqual(['b1', 's1']);
  });

  it('is empty for an actor with no resting orders', () => {
    expect(unwrap(orderReservations(book, 'nobody' as ActorId, policy))).toEqual([]);
  });
});
