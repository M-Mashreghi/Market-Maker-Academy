import type { Side } from './order';
import type { ActorId, CashMinor, EventSeq, FillId, OrderId, PriceTicks, Quantity, VirtualTimeMs } from './units';

/**
 * An immutable execution between one resting (maker) and one incoming (taker)
 * order. The trade price is always the resting order's price.
 */
export interface Fill {
  readonly id: FillId;
  readonly seq: EventSeq;
  readonly at: VirtualTimeMs;
  readonly makerOrderId: OrderId;
  readonly takerOrderId: OrderId;
  readonly makerActorId: ActorId;
  readonly takerActorId: ActorId;
  /** Side of the incoming (taker) order. */
  readonly aggressorSide: Side;
  readonly priceTicks: PriceTicks;
  readonly quantity: Quantity;
  /** Fee charged to the maker; non-negative in v1 (no rebates). */
  readonly makerFeeMinor: CashMinor;
  /** Fee charged to the taker; non-negative. */
  readonly takerFeeMinor: CashMinor;
}
