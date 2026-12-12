import type { ActorId, EventSeq, OrderId, PriceTicks, Quantity, VirtualTimeMs } from './units';

export type Side = 'buy' | 'sell';
export type OrderKind = 'limit' | 'market';

/**
 * Order lifecycle. Only `active` and `partially_filled` orders rest in the book.
 * Terminal states never change again; a canceled order can never fill.
 */
export type OrderStatus = 'active' | 'partially_filled' | 'filled' | 'canceled' | 'expired';

interface OrderBase {
  readonly id: OrderId;
  readonly actorId: ActorId;
  readonly side: Side;
  /** Original requested size. */
  readonly quantity: Quantity;
  /** Size still open. 0 once filled, canceled or expired. */
  readonly remaining: number;
  /** Engine sequence at acceptance: the FIFO key within a price level. */
  readonly arrivalSeq: EventSeq;
  readonly acceptedAt: VirtualTimeMs;
  readonly status: OrderStatus;
}

export interface LimitOrder extends OrderBase {
  readonly kind: 'limit';
  readonly priceTicks: PriceTicks;
}

/** A market order never rests: any unfilled remainder expires immediately. */
export interface MarketOrder extends OrderBase {
  readonly kind: 'market';
}

export type Order = LimitOrder | MarketOrder;

/** One side of a two-sided player quote. */
export interface QuoteSide {
  readonly priceTicks: PriceTicks;
  readonly quantity: Quantity;
}

/**
 * A market maker's two-sided quote. Either side may be absent. When both are
 * present the bid must be strictly below the ask (validated in TASK-1.7).
 */
export interface Quote {
  readonly bid: QuoteSide | null;
  readonly ask: QuoteSide | null;
}
