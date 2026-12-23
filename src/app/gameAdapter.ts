import type { DomainRejection, EngineApi, OrderId, PlayerAction, PriceTicks, PublicRunView, Quantity, RunResult, RunState, Transition } from '../core/types';
import { isRejection, revealRun, type RunReveal } from '../core/sim';
import type { DeliveredAction, GameAdapter, MarketSample, PendingAction, RunSnapshot } from './adapter';

function sampleOf(view: PublicRunView, previous: MarketSample | undefined, ownFill: boolean): MarketSample {
  const last = view.lastTradeTicks;
  return {
    at: view.now,
    bidTicks: view.bids[0]?.priceTicks ?? null,
    askTicks: view.asks[0]?.priceTicks ?? null,
    lastTradeTicks: last,
    markTicks: view.markTicks,
    othersTradeTicks: !ownFill && previous !== undefined && last !== previous.lastTradeTicks ? last : null,
    cashMinor: view.portfolio.cashMinor,
    position: view.portfolio.position,
  };
}

/**
 * The one implementation of `GameAdapter` (TASK-2.3.5). It owns the opaque
 * run state, is the only UI-side caller of the engine, and hands React
 * immutable snapshots. A snapshot stays the same object until a command
 * changes the run, so `useSyncExternalStore` re-renders only on change.
 *
 * Rendering is throttled here, never the simulation: one `advanceTo` may run
 * hundreds of engine steps, all sampled and logged, and notifies once.
 */
export interface AdapterOptions {
  /** Simulated delay of player commands in virtual ms (S08 Latency Challenge). */
  readonly latencyMs?: number;
}

export function createGameAdapter(api: EngineApi, initial: RunState, options: AdapterOptions = {}): GameAdapter {
  let state = initial;
  const latencyMs = options.latencyMs ?? 0;
  if (!Number.isSafeInteger(latencyMs) || latencyMs < 0 || latencyMs > 60_000) throw new Error('Latency must be a whole number of milliseconds from 0 to 60000.');
  const firstView = api.getPlayerView(state);
  let snapshot: RunSnapshot = { view: firstView, samples: [sampleOf(firstView, undefined, false)], events: firstView.recentEvents, latencyMs, pending: [], dropped: [], delivered: [] };
  let pending: PendingAction[] = [];
  let dropped: PendingAction[] = [];
  let delivered: DeliveredAction[] = [];
  let sent = 0;
  const listeners = new Set<(view: PublicRunView) => void>();

  /** Apply engine transitions in order, then publish one new snapshot. */
  const commit = (transitions: readonly Transition[]) => {
    const samples = [...snapshot.samples];
    const events = [...snapshot.events];
    let { view } = snapshot;
    for (const t of transitions) {
      state = t.state;
      view = api.getPlayerView(state);
      const ownFill = t.events.some((e) => e.type === 'fill');
      samples.push(sampleOf(view, samples[samples.length - 1], ownFill));
      events.push(...t.events);
    }
    if (view.status !== 'running' && view.status !== 'paused' && view.status !== 'ready' && pending.length > 0) {
      dropped = [...dropped, ...pending];
      pending = [];
    }
    snapshot = { view, samples, events, latencyMs, pending, dropped, delivered };
    for (const listener of listeners) listener(view);
  };

  /** Step the engine one tape item at a time up to `virtualMs`, collecting transitions; stops early when the run ends. */
  const runTo = (virtualMs: number, transitions: Transition[]): DomainRejection | null => {
    let current = state;
    for (;;) {
      const step = api.advance(current, 1);
      if (step.rejection !== null) return step.rejection;
      const view = api.getPlayerView(step.state);
      // The engine state is immutable, so a step past the target is simply dropped.
      if (view.now > virtualMs) break;
      transitions.push(step);
      current = step.state;
      state = current;
      if (view.status !== 'running') return null;
    }
    const rest = api.advanceUntil(current, virtualMs);
    if (rest.rejection !== null) return rest.rejection;
    transitions.push(rest);
    state = rest.state;
    return null;
  };

  /** One phase change; a refused one leaves the snapshot untouched. */
  const change = (step: (s: RunState) => Transition): DomainRejection | null => {
    const t = step(state);
    if (t.rejection === null) commit([t]);
    return t.rejection;
  };

  return {
    pause: () => change(api.pause),
    resume: () => change(api.resume),
    end: () => change(api.end),
    getView: () => snapshot.view,
    getSnapshot: () => snapshot,
    dispatch(action: PlayerAction): DomainRejection | null {
      const view = api.getPlayerView(state);
      if (latencyMs > 0 && view.status === 'running') {
        sent += 1;
        pending = [...pending, { number: sent, action, sentAt: view.now, dueAt: view.now + latencyMs }];
        commit([]);
        return null;
      }
      const t = api.submitAction(state, action);
      commit([t]);
      return t.rejection;
    },
    advanceTo(virtualMs: number): DomainRejection | null {
      const start = state;
      const transitions: Transition[] = [];
      // Deliver each delayed command exactly at its due time, never earlier, in the order sent.
      while (pending.length > 0 && (pending[0] as PendingAction).dueAt <= virtualMs) {
        const due = (pending[0] as PendingAction).dueAt;
        const rejection = runTo(due, transitions);
        if (rejection !== null) {
          state = start;
          return finishAdvance(transitions, rejection);
        }
        if (api.getPlayerView(state).status !== 'running') break;
        while (pending.length > 0 && (pending[0] as PendingAction).dueAt === due) {
          const next = pending[0] as PendingAction;
          pending = pending.slice(1);
          const t = api.submitAction(state, next.action);
          transitions.push(t);
          state = t.state;
          delivered = [...delivered, { ...next, rejection: t.rejection }];
        }
      }
      // A run that ended while delivering commands is not an error; otherwise the engine answers for the state.
      const endedHere = transitions.length > 0 && api.getPlayerView(state).status !== 'running';
      const rejection = endedHere ? null : runTo(virtualMs, transitions);
      state = start;
      return finishAdvance(transitions, rejection);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    finish(): RunResult {
      return api.finish(state);
    },
    reveal(): RunReveal | null {
      const r = revealRun(state);
      return isRejection(r) ? null : r;
    },
  };

  function finishAdvance(transitions: readonly Transition[], rejection: DomainRejection | null): DomainRejection | null {
    if (transitions.length > 0) commit(transitions);
    return rejection;
  }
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
