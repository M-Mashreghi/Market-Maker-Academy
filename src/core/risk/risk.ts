/**
 * Pre-trade risk rules and reservations (TASK-1.7, ENGINE_FORMAL_SPEC section 5).
 *
 * Default v1 policy: NO leverage and NO short selling unless the scenario sets
 * `shortAllowed`. Every check is pure and runs BEFORE the order reaches the
 * book, so a rejected action never mutates anything.
 *
 * Worst-case exposure: all of an actor's resting orders plus the new order(s)
 * are assumed to fill completely and at the same time.
 * - Buy side: free cash = cash - reserved cash must cover the new order's
 *   worst-case cost. A limit buy reserves qty * limit * tickValue plus the fee
 *   at the higher of the maker/taker rates. A market buy's worst case is
 *   computed by walking the current asks (its unfilled remainder expires).
 * - Sell side: without shorts, free inventory = position - resting sell size
 *   must cover the order. With shorts, the worst-case position must stay
 *   within -maxAbsInventory.
 * - Position limit: position + resting buys + new buys <= maxAbsInventory.
 * Check order (deterministic): position limit, then cash or inventory.
 */
import type { ActorId, CashMinor, LimitOrder, Order, OrderId, Portfolio, PriceTicks, Quantity, TickValueMinor } from '../types';
import type { OrderSpec } from '../domain/orders';
import { ok, reject, type Result } from '../domain/result';
import { cashMinor, checkedAdd, notionalMinor } from '../domain/units';
import { cancelOrder, type OrderBook } from '../orderbook/book';
import { computeFee, type FeeSchedule } from '../portfolio/ledger';

export interface RiskPolicy {
  readonly maxAbsInventory: number;
  readonly shortAllowed: boolean;
  readonly fees: FeeSchedule;
  readonly tickValueMinor: TickValueMinor;
}

export interface Exposure {
  readonly reservedCashMinor: number;
  /** Resting sell size (inventory set aside for asks). */
  readonly reservedPosition: number;
  readonly restingBuyQuantity: number;
  readonly restingSellQuantity: number;
}

export const NO_EXPOSURE: Exposure = Object.freeze({ reservedCashMinor: 0, reservedPosition: 0, restingBuyQuantity: 0, restingSellQuantity: 0 });

export function riskPolicyFromScenario(
  scenario: { readonly asset: { readonly tickValueMinor: number }; readonly portfolio: { readonly maxAbsInventory: number; readonly shortAllowed: boolean } },
  fees: FeeSchedule,
): RiskPolicy {
  return Object.freeze({
    maxAbsInventory: scenario.portfolio.maxAbsInventory,
    shortAllowed: scenario.portfolio.shortAllowed,
    fees,
    tickValueMinor: scenario.asset.tickValueMinor as TickValueMinor,
  });
}

const worstFeeBps = (fees: FeeSchedule) => (fees.makerBps > fees.takerBps ? fees.makerBps : fees.takerBps);

/** Cash a resting/limit buy must reserve: notional at its limit plus the worst-case fee. */
export function limitBuyReservation(quantity: Quantity, limit: PriceTicks, policy: RiskPolicy): Result<CashMinor> {
  const notional = notionalMinor(quantity, limit, policy.tickValueMinor);
  if (!notional.ok) return notional;
  const fee = computeFee(notional.value, worstFeeBps(policy.fees));
  if (!fee.ok) return fee;
  const total = checkedAdd(notional.value, fee.value);
  return total.ok ? cashMinor(total.value) : total;
}

/** Worst-case reservation held by one resting order. */
export interface OrderReservation {
  readonly orderId: OrderId;
  readonly side: 'buy' | 'sell';
  readonly priceTicks: PriceTicks;
  /** Open size; the reservation covers only this, never the filled part. */
  readonly remaining: number;
  /** Buys: remaining x limit x tick value plus the fee at the higher of the maker/taker rates. Sells: 0. */
  readonly reservedCashMinor: number;
  /** Sells: remaining units of inventory. Buys: 0. */
  readonly reservedQuantity: number;
}

/**
 * Per-order worst-case reservations for an actor, in book order (bids best
 * first, then asks best first). Derived from the book on every call, so a
 * cancel, a partial fill or a full fill changes them exactly once.
 */
export function orderReservations(book: OrderBook, actor: ActorId, policy: RiskPolicy): Result<readonly OrderReservation[]> {
  const out: OrderReservation[] = [];
  for (const order of [...book.bids, ...book.asks].flatMap((level) => level.orders)) {
    if (order.actorId !== actor) continue;
    let cash = 0;
    if (order.side === 'buy') {
      const r = limitBuyReservation(order.remaining as Quantity, order.priceTicks, policy);
      if (!r.ok) return r;
      cash = r.value;
    }
    out.push(
      Object.freeze({
        orderId: order.id,
        side: order.side,
        priceTicks: order.priceTicks,
        remaining: order.remaining,
        reservedCashMinor: cash,
        reservedQuantity: order.side === 'sell' ? order.remaining : 0,
      }),
    );
  }
  return ok(Object.freeze(out));
}

/** Reservations implied by an actor's resting orders: the sum of `orderReservations`. */
export function exposureOf(book: OrderBook, actor: ActorId, policy: RiskPolicy): Result<Exposure> {
  const per = orderReservations(book, actor, policy);
  if (!per.ok) return per;
  let reservedCash = 0;
  let buyQty = 0;
  let sellQty = 0;
  for (const r of per.value) {
    const sum = checkedAdd(reservedCash, r.reservedCashMinor);
    if (!sum.ok) return sum;
    reservedCash = sum.value;
    if (r.side === 'buy') buyQty += r.remaining;
    else sellQty += r.remaining;
  }
  return ok(Object.freeze({ reservedCashMinor: reservedCash, reservedPosition: sellQty, restingBuyQuantity: buyQty, restingSellQuantity: sellQty }));
}

/** Worst-case cash for a market buy against the current asks (other actors only), with per-fill taker fees. */
export function marketBuyWorstCost(book: OrderBook, actor: ActorId, quantity: number, policy: RiskPolicy): Result<CashMinor> {
  let left = quantity;
  let total = 0;
  for (const level of book.asks) {
    for (const order of level.orders) {
      if (left === 0) break;
      if (order.actorId === actor) continue; // would be a self-trade and rejected by the book
      const qty = Math.min(left, order.remaining);
      left -= qty;
      const notional = notionalMinor(qty as Quantity, level.priceTicks, policy.tickValueMinor);
      if (!notional.ok) return notional;
      const fee = computeFee(notional.value, policy.fees.takerBps);
      if (!fee.ok) return fee;
      const sum = checkedAdd(total, notional.value + fee.value);
      if (!sum.ok) return sum;
      total = sum.value;
    }
  }
  return cashMinor(total);
}

/** Add one order's worst-case effect to an exposure (used to check quotes side by side). */
function addToExposure(exposure: Exposure, side: 'buy' | 'sell', quantity: number, cash: number): Exposure {
  return side === 'buy'
    ? { ...exposure, reservedCashMinor: exposure.reservedCashMinor + cash, restingBuyQuantity: exposure.restingBuyQuantity + quantity }
    : { ...exposure, reservedPosition: exposure.reservedPosition + quantity, restingSellQuantity: exposure.restingSellQuantity + quantity };
}

/**
 * Check one validated order against the account, its current exposure and the
 * policy. Returns the cash the order needs (0 for sells) or a typed rejection.
 */
export function checkOrderRisk(portfolio: Portfolio, exposure: Exposure, book: OrderBook, actor: ActorId, order: OrderSpec, policy: RiskPolicy): Result<CashMinor> {
  if (order.side === 'buy') {
    if (portfolio.position + exposure.restingBuyQuantity + order.quantity > policy.maxAbsInventory) return reject('POSITION_LIMIT');
    const cost = order.kind === 'limit' ? limitBuyReservation(order.quantity, order.priceTicks, policy) : marketBuyWorstCost(book, actor, order.quantity, policy);
    if (!cost.ok) return cost;
    const freeCash = portfolio.cashMinor - exposure.reservedCashMinor;
    if (cost.value > freeCash) return reject('INSUFFICIENT_CASH');
    return cost;
  }
  const worstPosition = portfolio.position - exposure.restingSellQuantity - order.quantity;
  if (policy.shortAllowed) {
    if (worstPosition < -policy.maxAbsInventory) return reject('POSITION_LIMIT');
  } else if (worstPosition < 0) {
    return reject('INSUFFICIENT_INVENTORY');
  }
  return ok(0 as CashMinor);
}

export interface QuoteRequest {
  readonly bid: OrderSpec | null;
  readonly ask: OrderSpec | null;
}

/**
 * Check a two-sided quote as if both sides could fill at once. The bid must be
 * strictly below the ask; each side must be covered on its own (a bid fill is
 * never assumed to fund the ask, and vice versa).
 */
export function checkQuoteRisk(portfolio: Portfolio, exposure: Exposure, book: OrderBook, actor: ActorId, quote: QuoteRequest, policy: RiskPolicy): Result<Exposure> {
  const { bid, ask } = quote;
  if (bid && bid.side !== 'buy') return reject('INVALID_SIDE');
  if (ask && ask.side !== 'sell') return reject('INVALID_SIDE');
  if (bid?.kind === 'limit' && ask?.kind === 'limit' && bid.priceTicks >= ask.priceTicks) return reject('CROSSED_QUOTE');
  let current = exposure;
  for (const side of [bid, ask]) {
    if (!side) continue;
    const r = checkOrderRisk(portfolio, current, book, actor, side, policy);
    if (!r.ok) return r;
    current = addToExposure(current, side.side, side.quantity, r.value);
  }
  return ok(Object.freeze(current));
}

/** Portfolio snapshot with derived reservations filled in (for views and reconciliation). */
export function withReservations(portfolio: Portfolio, exposure: Exposure): Portfolio {
  return Object.freeze({ ...portfolio, reservedCashMinor: exposure.reservedCashMinor as CashMinor, reservedPosition: exposure.reservedPosition });
}

/**
 * End-of-session policy (TASK-1.7.5): every resting order of the actor is
 * canceled, releasing its reservation. No liquidation trades are invented:
 * remaining inventory is valued at the scenario's final public mark by the
 * ledger. Returns the new book and the canceled order snapshots in book order.
 */
export function cancelAllForActor(book: OrderBook, actor: ActorId): { readonly book: OrderBook; readonly canceled: readonly Order[] } {
  const mine: LimitOrder[] = [...book.bids, ...book.asks].flatMap((level) => level.orders).filter((o) => o.actorId === actor);
  let current = book;
  const canceled: Order[] = [];
  for (const order of mine) {
    const r = cancelOrder(current, order.id, actor);
    if (r.ok) {
      current = r.value.book;
      canceled.push(r.value.order);
    }
  }
  return { book: current, canceled: Object.freeze(canceled) };
}
