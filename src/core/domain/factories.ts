/**
 * Deterministic test factories for orders (TASK-1.1.4). Pure and usable from
 * any test; they go through the real validators so a factory can never build
 * an order the engine would reject.
 */
import type { LimitOrder, MarketOrder, Side } from '../types';
import { DEFAULT_INSTRUMENT_RULES, acceptOrder, validateOrderRequest, type InstrumentRules } from './orders';
import { unwrap } from './result';
import { eventSeq, virtualTimeMs } from './units';

export interface LimitOrderOverrides {
  readonly id?: string;
  readonly actorId?: string;
  readonly side?: Side;
  readonly priceTicks?: number;
  readonly quantity?: number;
  readonly arrivalSeq?: number;
  readonly acceptedAt?: number;
  readonly rules?: InstrumentRules;
}

export function makeLimitOrder(overrides: LimitOrderOverrides = {}): LimitOrder {
  const spec = unwrap(
    validateOrderRequest(overrides.rules ?? DEFAULT_INSTRUMENT_RULES, {
      kind: 'limit',
      id: overrides.id ?? 'L1',
      actorId: overrides.actorId ?? 'maker-1',
      side: overrides.side ?? 'buy',
      priceTicks: overrides.priceTicks ?? 10_000,
      quantity: overrides.quantity ?? 1,
    }),
  );
  return acceptOrder(spec, unwrap(eventSeq(overrides.arrivalSeq ?? 1)), unwrap(virtualTimeMs(overrides.acceptedAt ?? 0))) as LimitOrder;
}

export function makeMarketOrder(overrides: Omit<LimitOrderOverrides, 'priceTicks'> = {}): MarketOrder {
  const spec = unwrap(
    validateOrderRequest(overrides.rules ?? DEFAULT_INSTRUMENT_RULES, {
      kind: 'market',
      id: overrides.id ?? 'M1',
      actorId: overrides.actorId ?? 'taker-1',
      side: overrides.side ?? 'sell',
      quantity: overrides.quantity ?? 1,
    }),
  );
  return acceptOrder(spec, unwrap(eventSeq(overrides.arrivalSeq ?? 1)), unwrap(virtualTimeMs(overrides.acceptedAt ?? 0))) as MarketOrder;
}
