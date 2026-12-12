/** Small helpers for driving the engine in tests. Pure; no Node APIs. */
import { isRejection } from '../core/sim';
import type { EngineApi, OrderId, PlayerAction, PriceTicks, PublicRunView, Quantity, RunState, ScenarioDefinition, Transition } from '../core/types';

export function must(t: Transition): RunState {
  if (t.rejection) throw new Error(t.rejection.code);
  return t.state;
}

export function startAt(api: EngineApi, scenario: ScenarioDefinition, seed: string, at: number): RunState {
  const created = api.createRun(scenario, seed);
  if (isRejection(created)) throw new Error(created.code);
  return must(api.advanceUntil(must(api.start(created)), at));
}

export const bid = (id: string, price: number, qty: number): PlayerAction => ({ kind: 'place_limit', orderId: id as OrderId, side: 'buy', priceTicks: price as PriceTicks, quantity: qty as Quantity });
export const ask = (id: string, price: number, qty: number): PlayerAction => ({ kind: 'place_limit', orderId: id as OrderId, side: 'sell', priceTicks: price as PriceTicks, quantity: qty as Quantity });
export const cancel = (id: string): PlayerAction => ({ kind: 'cancel', orderId: id as OrderId });
export const freeCash = (v: PublicRunView) => v.portfolio.cashMinor - v.portfolio.reservedCashMinor;
export const freeInventory = (v: PublicRunView) => v.portfolio.position - v.portfolio.reservedPosition;

/** Advance in 250 ms steps until `done` holds (or the session ends). */
export function advanceUntilTrue(api: EngineApi, state: RunState, done: (v: PublicRunView) => boolean): RunState {
  let s = state;
  while (!done(api.getPlayerView(s)) && api.getPlayerView(s).status === 'running') s = must(api.advanceUntil(s, api.getPlayerView(s).now + 250));
  return s;
}

