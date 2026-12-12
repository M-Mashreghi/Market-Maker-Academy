/**
 * Price-time priority limit order book (TASK-1.3, ENGINE_FORMAL_SPEC section 3).
 *
 * - Bids sort by price descending, asks by price ascending; within a level,
 *   orders keep arrival (FIFO) order. Arrival order is the `arrivalSeq` the
 *   engine stamped at acceptance; the book never reorders a level.
 * - An incoming order executes against the best opposite level while it
 *   crosses (buy: limit >= ask; sell: limit <= bid; market: always). Every
 *   execution prints at the RESTING order's price.
 * - A limit remainder rests at its own price at the back of its level. A market
 *   remainder expires and never rests.
 * - Self-trade policy "reject incoming": if the incoming order would execute
 *   against a resting order of the same actor, the whole incoming order is
 *   rejected with SELF_TRADE and nothing changes.
 * - Every operation is pure: it returns a new frozen book (or a rejection) and
 *   never mutates its inputs. Fees and cash are applied by the ledger (TASK-1.4).
 */
import type { ActorId, LimitOrder, Order, OrderId, PriceTicks, Quantity, Side } from '../types';
import { ok, reject, type Result } from '../domain/result';
import { withOrderChanges } from '../domain/orders';

export interface PriceLevel {
  readonly priceTicks: PriceTicks;
  /** FIFO queue; every order has 0 < remaining <= quantity. */
  readonly orders: readonly LimitOrder[];
}

export interface OrderBook {
  /** Price descending. */
  readonly bids: readonly PriceLevel[];
  /** Price ascending. */
  readonly asks: readonly PriceLevel[];
}

/** One match between the incoming (taker) order and one resting (maker) order. */
export interface Execution {
  readonly makerOrderId: OrderId;
  readonly takerOrderId: OrderId;
  readonly makerActorId: ActorId;
  readonly takerActorId: ActorId;
  readonly aggressorSide: Side;
  readonly priceTicks: PriceTicks;
  readonly quantity: Quantity;
  /** Maker's remaining size after this execution (0 means fully filled). */
  readonly makerRemaining: number;
}

export interface SubmitOutcome {
  readonly book: OrderBook;
  readonly executions: readonly Execution[];
  /** Final snapshot of the incoming order: filled, partially_filled/active (resting) or expired. */
  readonly order: Order;
  /** Quantity left resting in the book (limit orders only). */
  readonly restedQuantity: number;
  /** Market-order remainder that expired unfilled. */
  readonly expiredQuantity: number;
}

export interface CancelOutcome {
  readonly book: OrderBook;
  readonly order: LimitOrder;
  readonly canceledQuantity: number;
}

export const EMPTY_BOOK: OrderBook = Object.freeze({ bids: Object.freeze([]), asks: Object.freeze([]) });

function levelsFor(book: OrderBook, side: Side): readonly PriceLevel[] {
  return side === 'buy' ? book.bids : book.asks;
}

/** True if `a` has better priority than `b` on that side. */
function better(side: Side, a: number, b: number): boolean {
  return side === 'buy' ? a > b : a < b;
}

function crosses(incoming: Order, restingPrice: number): boolean {
  if (incoming.kind === 'market') return true;
  return incoming.side === 'buy' ? incoming.priceTicks >= restingPrice : incoming.priceTicks <= restingPrice;
}

export function findOrder(book: OrderBook, id: OrderId): LimitOrder | null {
  for (const level of [...book.bids, ...book.asks]) {
    for (const order of level.orders) if (order.id === id) return order;
  }
  return null;
}

export function bestBid(book: OrderBook): PriceTicks | null {
  return book.bids[0]?.priceTicks ?? null;
}

export function bestAsk(book: OrderBook): PriceTicks | null {
  return book.asks[0]?.priceTicks ?? null;
}

/** Aggregated public depth: price, total size and order count. Never exposes order ids or actors. */
export function depth(book: OrderBook, side: Side, maxLevels = 10): readonly { priceTicks: PriceTicks; quantity: number; orderCount: number }[] {
  return levelsFor(book, side)
    .slice(0, maxLevels)
    .map((level) => ({ priceTicks: level.priceTicks, quantity: level.orders.reduce((sum, o) => sum + o.remaining, 0), orderCount: level.orders.length }));
}

function insertResting(levels: readonly PriceLevel[], side: Side, order: LimitOrder): PriceLevel[] {
  const result = [...levels];
  const index = result.findIndex((level) => !better(side, level.priceTicks, order.priceTicks));
  const existing = index >= 0 ? result[index] : undefined;
  if (existing && existing.priceTicks === order.priceTicks) {
    result[index] = Object.freeze({ priceTicks: existing.priceTicks, orders: Object.freeze([...existing.orders, order]) });
  } else {
    const level = Object.freeze({ priceTicks: order.priceTicks, orders: Object.freeze([order]) });
    result.splice(index >= 0 ? index : result.length, 0, level);
  }
  return result;
}

/**
 * Submit an accepted order (from `acceptOrder`). Rejections leave the book
 * untouched: DUPLICATE_ORDER_ID if the id is resting, SELF_TRADE per policy.
 */
export function submitOrder(book: OrderBook, order: Order): Result<SubmitOutcome> {
  if (order.status !== 'active' || order.remaining !== order.quantity) {
    throw new Error('submitOrder: expects a freshly accepted order (status active, nothing filled).');
  }
  if (findOrder(book, order.id) !== null) return reject('DUPLICATE_ORDER_ID');

  const opposite: Side = order.side === 'buy' ? 'sell' : 'buy';
  const oppositeLevels = levelsFor(book, opposite);

  // Plan the executions first; commit only if the self-trade policy allows it.
  let left = order.remaining;
  const executions: Execution[] = [];
  const newOpposite: PriceLevel[] = [];
  let levelIndex = 0;
  for (; levelIndex < oppositeLevels.length && left > 0; levelIndex += 1) {
    const level = oppositeLevels[levelIndex];
    if (level === undefined || !crosses(order, level.priceTicks)) break;
    const remainingOrders: LimitOrder[] = [];
    for (const resting of level.orders) {
      if (left === 0) {
        remainingOrders.push(resting);
        continue;
      }
      if (resting.actorId === order.actorId) return reject('SELF_TRADE');
      const qty = Math.min(left, resting.remaining);
      left -= qty;
      const makerRemaining = resting.remaining - qty;
      executions.push(
        Object.freeze({
          makerOrderId: resting.id,
          takerOrderId: order.id,
          makerActorId: resting.actorId,
          takerActorId: order.actorId,
          aggressorSide: order.side,
          priceTicks: level.priceTicks,
          quantity: qty as Quantity,
          makerRemaining,
        }),
      );
      if (makerRemaining > 0) {
        remainingOrders.push(withOrderChanges(resting, { remaining: makerRemaining, status: 'partially_filled' }) as LimitOrder);
      }
    }
    if (remainingOrders.length > 0) newOpposite.push(Object.freeze({ priceTicks: level.priceTicks, orders: Object.freeze(remainingOrders) }));
  }
  newOpposite.push(...oppositeLevels.slice(levelIndex));

  const filled = order.quantity - left;
  let restedQuantity = 0;
  let expiredQuantity = 0;
  let sameSide = [...levelsFor(book, order.side)];
  let finalOrder: Order;
  if (left === 0) {
    finalOrder = withOrderChanges(order, { remaining: 0, status: 'filled' });
  } else if (order.kind === 'market') {
    expiredQuantity = left;
    finalOrder = withOrderChanges(order, { remaining: 0, status: 'expired' });
  } else {
    restedQuantity = left;
    finalOrder = withOrderChanges(order, { remaining: left, status: filled > 0 ? 'partially_filled' : 'active' });
    sameSide = insertResting(sameSide, order.side, finalOrder as LimitOrder);
  }

  const bids = order.side === 'buy' ? sameSide : newOpposite;
  const asks = order.side === 'buy' ? newOpposite : sameSide;
  return ok(
    Object.freeze({
      book: Object.freeze({ bids: Object.freeze(bids), asks: Object.freeze(asks) }),
      executions: Object.freeze(executions),
      order: finalOrder,
      restedQuantity,
      expiredQuantity,
    }),
  );
}

/** Cancel a resting order. Only its owner may cancel; unknown or already-terminal ids are UNKNOWN_ORDER. */
export function cancelOrder(book: OrderBook, id: OrderId, actor: ActorId): Result<CancelOutcome> {
  const resting = findOrder(book, id);
  if (resting === null) return reject('UNKNOWN_ORDER');
  if (resting.actorId !== actor) return reject('NOT_ORDER_OWNER');
  const strip = (levels: readonly PriceLevel[]) =>
    Object.freeze(
      levels
        .map((level) => (level.priceTicks === resting.priceTicks ? Object.freeze({ priceTicks: level.priceTicks, orders: Object.freeze(level.orders.filter((o) => o.id !== id)) }) : level))
        .filter((level) => level.orders.length > 0),
    );
  return ok(
    Object.freeze({
      book: Object.freeze({
        bids: resting.side === 'buy' ? strip(book.bids) : book.bids,
        asks: resting.side === 'sell' ? strip(book.asks) : book.asks,
      }),
      order: withOrderChanges(resting, { remaining: 0, status: 'canceled' }) as LimitOrder,
      canceledQuantity: resting.remaining,
    }),
  );
}

/**
 * Structural invariants. An empty list means the book is valid. Used by tests
 * after every operation and by later replay verification (TASK-1.9).
 */
export function checkBookInvariants(book: OrderBook): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const side of ['buy', 'sell'] as const) {
    const levels = levelsFor(book, side);
    levels.forEach((level, i) => {
      const previous = levels[i - 1];
      if (previous && !better(side, previous.priceTicks, level.priceTicks)) problems.push(`${side} levels not strictly sorted at index ${i}`);
      if (level.orders.length === 0) problems.push(`${side} level ${level.priceTicks} is empty`);
      level.orders.forEach((o, j) => {
        if (o.side !== side) problems.push(`order ${o.id} on the wrong side`);
        if (o.priceTicks !== level.priceTicks) problems.push(`order ${o.id} price differs from its level`);
        if (!(o.remaining > 0 && o.remaining <= o.quantity && Number.isSafeInteger(o.remaining))) problems.push(`order ${o.id} has invalid remaining ${o.remaining}`);
        if (o.status !== 'active' && o.status !== 'partially_filled') problems.push(`order ${o.id} rests with status ${o.status}`);
        const prev = level.orders[j - 1];
        if (prev && prev.arrivalSeq >= o.arrivalSeq) problems.push(`FIFO violated at ${side} ${level.priceTicks}`);
        if (seen.has(o.id)) problems.push(`duplicate resting id ${o.id}`);
        seen.add(o.id);
      });
    });
  }
  const bid = bestBid(book);
  const ask = bestAsk(book);
  if (bid !== null && ask !== null && bid >= ask) problems.push(`crossed book: best bid ${bid} >= best ask ${ask}`);
  return problems;
}
