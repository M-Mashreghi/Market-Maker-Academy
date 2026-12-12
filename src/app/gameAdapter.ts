import type { DomainRejection, EngineApi, OrderId, PlayerAction, PriceTicks, PublicRunView, Quantity, RunResult, RunState } from '../core/types';
import type { GameAdapter } from './adapter';

/**
 * The one implementation of `GameAdapter` (TASK-2.3.5). It owns the opaque
 * run state, is the only UI-side caller of the engine, and hands React
 * immutable player views. A view object stays the same until a command
 * changes the run, so `useSyncExternalStore` re-renders only on change.
 */
export function createGameAdapter(api: EngineApi, initial: RunState): GameAdapter {
  let state = initial;
  let view = api.getPlayerView(state);
  const listeners = new Set<(view: PublicRunView) => void>();
  const commit = (next: RunState) => {
    state = next;
    view = api.getPlayerView(state);
    for (const listener of listeners) listener(view);
  };
  return {
    getView: () => view,
    dispatch(action: PlayerAction): DomainRejection | null {
      const t = api.submitAction(state, action);
      commit(t.state);
      return t.rejection;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    finish(): RunResult {
      return api.finish(state);
    },
  };
}

export interface QuoteOrder {
  readonly bid: number;
  readonly ask: number;
  readonly size: number;
}

export type QuoteOutcome =
  | { readonly placed: true; readonly bidId: OrderId; readonly askId: OrderId }
  | { readonly placed: false; readonly side: 'bid' | 'ask'; readonly rejection: DomainRejection; readonly bidCanceled: boolean };

/**
 * Post a two-sided quote as two typed limit orders with exactly the displayed
 * prices and size: the bid first, then the ask. The engine checks each one;
 * if the ask is rejected after the bid was accepted, the bid is canceled so a
 * quote is never left half-placed.
 */
export function submitQuote(adapter: GameAdapter, quote: QuoteOrder, quoteNumber: number): QuoteOutcome {
  const bidId = `q${quoteNumber}-bid` as OrderId;
  const askId = `q${quoteNumber}-ask` as OrderId;
  const bidRejection = adapter.dispatch({ kind: 'place_limit', orderId: bidId, side: 'buy', priceTicks: quote.bid as PriceTicks, quantity: quote.size as Quantity });
  if (bidRejection !== null) return { placed: false, side: 'bid', rejection: bidRejection, bidCanceled: false };
  const askRejection = adapter.dispatch({ kind: 'place_limit', orderId: askId, side: 'sell', priceTicks: quote.ask as PriceTicks, quantity: quote.size as Quantity });
  if (askRejection === null) return { placed: true, bidId, askId };
  const stillOpen = adapter.getView().myOrders.some((o) => o.id === bidId);
  if (stillOpen) adapter.dispatch({ kind: 'cancel', orderId: bidId });
  return { placed: false, side: 'ask', rejection: askRejection, bidCanceled: stillOpen };
}
