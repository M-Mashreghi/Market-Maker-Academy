/**
 * Order vocabulary at runtime (TASK-1.1): side/kind parsing, instrument rules
 * (tick grid and allowed sizes), validation of untrusted order requests and
 * immutable order snapshots. Matching and lifecycle changes are TASK-1.3+.
 */
import type {
  ActorId,
  EventSeq,
  LimitOrder,
  MarketOrder,
  Order,
  OrderId,
  OrderKind,
  PriceTicks,
  Quantity,
  Side,
  VirtualTimeMs,
} from '../types';
import { LIMITS } from '../types';
import { ok, reject, type Result } from './result';
import { actorId, orderId, priceTicks, quantity } from './units';

export function parseSide(value: unknown): Result<Side> {
  return value === 'buy' || value === 'sell' ? ok(value) : reject('INVALID_SIDE');
}

export function parseOrderKind(value: unknown): Result<OrderKind> {
  return value === 'limit' || value === 'market' ? ok(value) : reject('INVALID_ORDER_KIND');
}

export function oppositeSide(side: Side): Side {
  return side === 'buy' ? 'sell' : 'buy';
}

/**
 * Per-instrument trading rules. Prices must lie on the grid
 * `minPriceTicks + k * priceIncrementTicks`; sizes must be multiples of
 * `lotSize` within [minQuantity, maxQuantity].
 */
export interface InstrumentRules {
  readonly priceIncrementTicks: number;
  readonly minPriceTicks: number;
  readonly maxPriceTicks: number;
  readonly lotSize: number;
  readonly minQuantity: number;
  readonly maxQuantity: number;
}

/** Default v1 rules: every whole tick is valid, any whole unit up to the core limit. */
export const DEFAULT_INSTRUMENT_RULES: InstrumentRules = Object.freeze({
  priceIncrementTicks: 1,
  minPriceTicks: 1,
  maxPriceTicks: LIMITS.maxPriceTicks,
  lotSize: 1,
  minQuantity: 1,
  maxQuantity: LIMITS.maxQuantity,
});

/** Validate rules themselves (scenario data). Returns the frozen rules or a rejection. */
export function instrumentRules(raw: InstrumentRules): Result<InstrumentRules> {
  const { priceIncrementTicks, minPriceTicks, maxPriceTicks, lotSize, minQuantity, maxQuantity } = raw;
  const prices = [priceIncrementTicks, minPriceTicks, maxPriceTicks].map((v) => priceTicks(v));
  if (prices.some((r) => !r.ok) || minPriceTicks > maxPriceTicks) return reject('INVALID_PRICE');
  const sizes = [lotSize, minQuantity, maxQuantity].map((v) => quantity(v));
  if (sizes.some((r) => !r.ok) || minQuantity > maxQuantity || minQuantity % lotSize !== 0) return reject('INVALID_QUANTITY');
  return ok(Object.freeze({ ...raw }));
}

export function validatePrice(rules: InstrumentRules, value: unknown): Result<PriceTicks> {
  const price = priceTicks(value);
  if (!price.ok) return price;
  if (price.value < rules.minPriceTicks || price.value > rules.maxPriceTicks) return reject('INVALID_PRICE');
  if ((price.value - rules.minPriceTicks) % rules.priceIncrementTicks !== 0) return reject('OFF_TICK_PRICE');
  return price;
}

export function validateQuantity(rules: InstrumentRules, value: unknown): Result<Quantity> {
  const qty = quantity(value);
  if (!qty.ok) return qty;
  if (qty.value < rules.minQuantity || qty.value > rules.maxQuantity || qty.value % rules.lotSize !== 0) {
    return reject('INVALID_QUANTITY');
  }
  return qty;
}

/** A validated, not-yet-accepted order. The engine assigns arrivalSeq and acceptedAt on acceptance. */
export type OrderSpec =
  | { readonly kind: 'limit'; readonly id: OrderId; readonly actorId: ActorId; readonly side: Side; readonly quantity: Quantity; readonly priceTicks: PriceTicks }
  | { readonly kind: 'market'; readonly id: OrderId; readonly actorId: ActorId; readonly side: Side; readonly quantity: Quantity };

/**
 * Validate an untrusted order request (e.g. from a player action payload or an
 * imported log). Checks run in a fixed order so the same bad input always
 * yields the same rejection code: kind, side, id, actor, quantity, price.
 */
export function validateOrderRequest(rules: InstrumentRules, raw: unknown): Result<OrderSpec> {
  if (typeof raw !== 'object' || raw === null) return reject('INVALID_ORDER_KIND');
  const r = raw as Record<string, unknown>;
  const kind = parseOrderKind(r.kind);
  if (!kind.ok) return kind;
  const side = parseSide(r.side);
  if (!side.ok) return side;
  const id = orderId(r.id);
  if (!id.ok) return id;
  const actor = actorId(r.actorId);
  if (!actor.ok) return actor;
  const qty = validateQuantity(rules, r.quantity);
  if (!qty.ok) return qty;
  const base = { id: id.value, actorId: actor.value, side: side.value, quantity: qty.value };
  if (kind.value === 'market') {
    if (r.priceTicks !== undefined) return reject('INVALID_PRICE');
    return ok(Object.freeze({ kind: 'market', ...base }));
  }
  const price = validatePrice(rules, r.priceTicks);
  if (!price.ok) return price;
  return ok(Object.freeze({ kind: 'limit', ...base, priceTicks: price.value }));
}

/** Build the immutable accepted-order snapshot for a validated spec. */
export function acceptOrder(spec: OrderSpec, arrivalSeq: EventSeq, acceptedAt: VirtualTimeMs): Order {
  const common = {
    id: spec.id,
    actorId: spec.actorId,
    side: spec.side,
    quantity: spec.quantity,
    remaining: spec.quantity as number,
    arrivalSeq,
    acceptedAt,
    status: 'active' as const,
  };
  if (spec.kind === 'limit') {
    const order: LimitOrder = { ...common, kind: 'limit', priceTicks: spec.priceTicks };
    return Object.freeze(order);
  }
  const order: MarketOrder = { ...common, kind: 'market' };
  return Object.freeze(order);
}

/** Copy-on-write update that always yields a new frozen snapshot; the input is never mutated. */
export function withOrderChanges(order: Order, changes: Partial<Pick<Order, 'remaining' | 'status'>>): Order {
  return Object.freeze({ ...order, ...changes }) as Order;
}
