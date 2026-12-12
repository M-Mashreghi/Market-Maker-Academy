/**
 * Exact numeric units for the deterministic market core (ADR-0007).
 *
 * Every financial quantity is a JavaScript `number` that MUST be a safe integer
 * (|n| <= Number.MAX_SAFE_INTEGER). Brands prevent mixing units at compile time;
 * runtime constructors and validators are implemented in TASK-1.1.
 */
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

/** Price expressed as an integer count of ticks. Positive for this asset model. */
export type PriceTicks = Brand<number, 'PriceTicks'>;
/** Cash value of one tick for one unit of quantity, in integer minor currency units. */
export type TickValueMinor = Brand<number, 'TickValueMinor'>;
/** Cash in integer minor currency units (for example cents). May be negative for deltas. */
export type CashMinor = Brand<number, 'CashMinor'>;
/** Order or fill size: a positive integer number of whole units. */
export type Quantity = Brand<number, 'Quantity'>;
/** Signed inventory position in whole units (negative only when a scenario allows shorts). */
export type Position = Brand<number, 'Position'>;
/** Integer basis points (1/100 of a percent) used for fee schedules. */
export type BasisPoints = Brand<number, 'BasisPoints'>;
/** Virtual simulation time in integer milliseconds since run start. Never wall-clock time. */
export type VirtualTimeMs = Brand<number, 'VirtualTimeMs'>;
/** Monotonic, gap-free sequence number assigned by the engine event queue. */
export type EventSeq = Brand<number, 'EventSeq'>;

/** Stable identifier of an order, unique within one run. */
export type OrderId = Brand<string, 'OrderId'>;
/** Stable identifier of an actor (the player or a simulated agent). */
export type ActorId = Brand<string, 'ActorId'>;
/** Stable identifier of a fill, unique within one run. */
export type FillId = Brand<string, 'FillId'>;

/** The reserved actor id for the human player. */
export const PLAYER_ACTOR_ID = 'player' as ActorId;

/**
 * Upper bounds accepted by the core. Values are chosen so that the largest
 * product the ledger computes (quantity * priceTicks * tickValueMinor) stays
 * below Number.MAX_SAFE_INTEGER (about 9.007e15): 1e6 * 1e8 * 1e4 = 1e18 would
 * overflow, so every multiplication is checked and rejected instead (ADR-0007).
 */
export const LIMITS = {
  maxPriceTicks: 100_000_000,
  maxTickValueMinor: 10_000,
  maxQuantity: 1_000_000,
  maxAbsCashMinor: 100_000_000_000_000,
  maxSeedLength: 256,
  maxActionLogLength: 50_000,
} as const;
