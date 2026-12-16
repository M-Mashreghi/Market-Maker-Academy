/**
 * The ONLY way an agent's view is built (TASK-1.6.1). It copies public book
 * depth and the agent's own account and orders. Latent fair value is read only
 * for an informed trader, only from the past (`now - signalDelayMs`), and only
 * via `fairValueAt` on the exogenous path. Everyone reads public headlines, from
 * their timestamp on: the starting price and the last trade are restated for
 * them, and quotes older than the latest headline are not fresh (ADR-0010).
 */
import type { ActorId } from '../types';
import { fairValueAt, publicNewsAt, type MarketEvent } from '../market/fairValue';
import type { OrderBook } from '../orderbook/book';
import type { Account } from '../portfolio/ledger';
import type { AgentObservation, AgentSpec } from './agents';

export interface ObservationInputs {
  readonly now: number;
  readonly book: OrderBook;
  readonly account: Account;
  readonly reservedCashMinor: number;
  readonly lastTradeTicks: number | null;
  /** When the resting quote behind the last trade was placed: its price reflects only news up to then. */
  readonly lastTradeQuotedAt: number;
  readonly referenceTicks: number;
  /** Inventory the agent started with. */
  readonly targetPosition: number;
  readonly fairValuePath: readonly MarketEvent[];
}

export function observeFor(agent: AgentSpec, inputs: ObservationInputs): AgentObservation {
  const { now, book, account } = inputs;
  const news = publicNewsAt(inputs.fairValuePath, now);
  const isFresh = (acceptedAt: number) => news.latestAt === null || acceptedAt >= news.latestAt;
  const myOrders = [...book.bids, ...book.asks]
    .flatMap((level) => level.orders)
    .filter((o) => o.actorId === (agent.id as ActorId))
    .map((o) => Object.freeze({ id: o.id as string, side: o.side, priceTicks: o.priceTicks as number, remaining: o.remaining, fresh: isFresh(o.acceptedAt) }));
  let signal: AgentObservation['signal'] = null;
  if (agent.type === 'informed_trader') {
    const observedAtMs = now - agent.params.signalDelayMs;
    const value = observedAtMs >= 0 ? fairValueAt(inputs.fairValuePath, observedAtMs) : null;
    signal = value === null ? null : Object.freeze({ fairValueTicks: value, observedAtMs });
  }
  const total = (orders: OrderBook['bids'][number]['orders']) => orders.reduce((n, o) => n + o.remaining, 0);
  const levels = (side: OrderBook['bids']) =>
    Object.freeze(side.slice(0, 10).map((l) => Object.freeze({ priceTicks: l.priceTicks as number, quantity: total(l.orders), freshQuantity: total(l.orders.filter((o) => isFresh(o.acceptedAt))) })));
  return Object.freeze({
    now,
    bids: levels(book.bids),
    asks: levels(book.asks),
    lastTradeTicks: inputs.lastTradeTicks === null ? null : inputs.lastTradeTicks + news.impactTicks - publicNewsAt(inputs.fairValuePath, inputs.lastTradeQuotedAt).impactTicks,
    referenceTicks: inputs.referenceTicks + news.impactTicks,
    position: account.portfolio.position,
    targetPosition: inputs.targetPosition,
    freeCashMinor: account.portfolio.cashMinor - inputs.reservedCashMinor,
    myOrders: Object.freeze(myOrders),
    signal,
  });
}
