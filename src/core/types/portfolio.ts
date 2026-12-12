import type { CashMinor, Position, PriceTicks } from './units';

/**
 * Authoritative per-actor ledger. Cash changes only through fills and explicit
 * fee events. Reservations back resting orders (ENGINE_FORMAL_SPEC section 5).
 */
export interface Portfolio {
  readonly cashMinor: CashMinor;
  readonly position: Position;
  /** Cash locked by resting buy orders (worst-case notional plus fees). */
  readonly reservedCashMinor: CashMinor;
  /** Inventory locked by resting sell orders. */
  readonly reservedPosition: number;
  /** Cumulative fees paid; already included in `cashMinor`. */
  readonly feesPaidMinor: CashMinor;
}

/** Mark-to-market valuation derived from a portfolio at a stated mark price. */
export interface Valuation {
  readonly markTicks: PriceTicks;
  /** cashMinor + position * markTicks * tickValueMinor */
  readonly equityMinor: CashMinor;
  /** equityMinor - initialEquityMinor (fees included). */
  readonly pnlMinor: CashMinor;
}
