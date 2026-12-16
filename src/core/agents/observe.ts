/**
 * The ONLY way an agent's view is built (TASK-1.6.1). It copies public book
 * depth and the agent's own account and orders. Latent fair value is read only
 * for an informed trader, only from the past (`now - signalDelayMs`), and only
 * via `fairValueAt` on the exogenous path.
 */
import type { ActorId } from '../types';
import { fairValueAt, type MarketEvent } from '../market/fairValue';
import { depth, type OrderBook } from '../orderbook/book';
import type { Account } from '../portfolio/ledger';
import type { AgentObservation, AgentSpec } from './agents';

export interface ObservationInputs {
  readonly now: number;
  readonly book: OrderBook;
  readonly account: Account;
  readonly reservedCashMinor: number;
  readonly lastTradeTicks: number | null;
  readonly referenceTicks: number;
  /** Inventory the agent started with. */
  readonly targetPosition: number;
  readonly fairValuePath: readonly MarketEvent[];
}

export function observeFor(agent: AgentSpec, inputs: ObservationInputs): AgentObservation {
  const { now, book, account } = inputs;
  const myOrders = [...book.bids, ...book.asks]
    .flatMap((level) => level.orders)
    .filter((o) => o.actorId === (agent.id as ActorId))
    .map((o) => Object.freeze({ id: o.id as string, side: o.side, priceTicks: o.priceTicks as number, remaining: o.remaining }));
  let signal: AgentObservation['signal'] = null;
  if (agent.type === 'informed_trader') {
    const observedAtMs = now - agent.params.signalDelayMs;
    const value = observedAtMs >= 0 ? fairValueAt(inputs.fairValuePath, observedAtMs) : null;
    signal = value === null ? null : Object.freeze({ fairValueTicks: value, observedAtMs });
  }
  const levels = (side: 'buy' | 'sell') => Object.freeze(depth(book, side, 10).map((l) => Object.freeze({ priceTicks: l.priceTicks as number, quantity: l.quantity })));
  return Object.freeze({
    now,
    bids: levels('buy'),
    asks: levels('sell'),
    lastTradeTicks: inputs.lastTradeTicks,
    referenceTicks: inputs.referenceTicks,
    position: account.portfolio.position,
    targetPosition: inputs.targetPosition,
    freeCashMinor: account.portfolio.cashMinor - inputs.reservedCashMinor,
    myOrders: Object.freeze(myOrders),
    signal,
  });
}
