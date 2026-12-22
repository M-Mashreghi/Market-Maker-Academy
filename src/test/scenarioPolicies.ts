/**
 * Baseline policies for scenario fixtures (TASK-4.2): simple, scripted players
 * that run on the real engine, so a scenario's seed fixtures, balance checks
 * and instructor walkthroughs come from actual fills, never invented numbers.
 */
import type { RunSnapshot } from '../app/adapter';
import { createGameAdapter } from '../app/gameAdapter';
import { createEngine, isRejection } from '../core/sim';
import { PLAYER_ACTOR_ID, type EngineApi, type Fill, type OrderId, type PlayerAction, type PriceTicks, type Quantity, type RunResult, type RunState, type Transition } from '../core/types';
import type { GameMode } from '../features/play/modes';

export interface QuotePolicy {
  readonly name: string;
  /** Ticks from the public mark to each quote; null places nothing (the no-action run). */
  readonly halfSpreadTicks: number | null;
  readonly size: number;
  /** Seconds between cancelling and re-placing both quotes. */
  readonly requoteEverySec: number;
  /** Skip the buy (or sell) side when the position is at or beyond this many units from the start. */
  readonly inventoryBand?: number;
  /** Move both quotes down by this many ticks per unit held above the start (up when below). */
  readonly skewTicksPerUnit?: number;
  /** When public news arrives, cancel at once and quote again only after this many seconds. */
  readonly newsPauseSec?: number;
}

export interface PolicyOutcome {
  readonly policy: string;
  readonly seed: string;
  readonly fills: number;
  readonly boughtUnits: number;
  readonly soldUnits: number;
  readonly finalPosition: number;
  readonly pnlMinor: number;
  readonly rejections: readonly string[];
  readonly finalEventDigest: string;
}

export const IDLE: QuotePolicy = { name: 'no action', halfSpreadTicks: null, size: 0, requoteEverySec: 10 };

function must(t: Transition): RunState {
  if (t.rejection !== null) throw new Error(`policy: unexpected ${t.rejection.code}`);
  return t.state;
}

export function playPolicy(mode: GameMode, seed: string, policy: QuotePolicy, api: EngineApi = createEngine(mode.engineOptions)): { result: RunResult; outcome: PolicyOutcome; state: RunState } {
  const created = api.createRun(mode.scenario, seed);
  if (isRejection(created)) throw new Error(`policy: ${created.code}`);
  let s = must(api.start(created));
  const durationMs = mode.scenario.durationVirtualSec * 1_000;
  const start = mode.scenario.portfolio.initialInventory;
  const rejections: string[] = [];
  let n = 0;
  const submit = (action: PlayerAction) => {
    const t = api.submitAction(s, action);
    if (t.rejection !== null) rejections.push(`${action.kind}:${t.rejection.code}`);
    s = t.state;
  };
  const quote = () => {
    const view = api.getPlayerView(s);
    for (const o of view.myOrders) submit({ kind: 'cancel', orderId: o.id });
    if (policy.halfSpreadTicks === null) return;
    const pos = (view.portfolio.position as number) - start;
    const mark = (view.markTicks as number) - Math.round((policy.skewTicksPerUnit ?? 0) * pos);
    const band = policy.inventoryBand ?? Infinity;
    if (pos < band) submit({ kind: 'place_limit', orderId: `b${n}` as OrderId, side: 'buy', priceTicks: (mark - policy.halfSpreadTicks) as PriceTicks, quantity: policy.size as Quantity });
    if (pos > -band) submit({ kind: 'place_limit', orderId: `a${n}` as OrderId, side: 'sell', priceTicks: (mark + policy.halfSpreadTicks) as PriceTicks, quantity: policy.size as Quantity });
    n += 1;
  };
  if (policy.newsPauseSec === undefined) {
    for (let at = 1_000; at < durationMs && policy.halfSpreadTicks !== null; at += policy.requoteEverySec * 1_000) {
      s = must(api.advanceUntil(s, at));
      if (api.getPlayerView(s).status !== 'running') break;
      quote();
    }
  } else {
    // Second by second, as a watchful player would: news cancels everything at once.
    let nextQuote = 1_000;
    for (let at = 1_000; at < durationMs && policy.halfSpreadTicks !== null; at += 1_000) {
      const t = api.advanceUntil(s, at);
      s = must(t);
      if (api.getPlayerView(s).status !== 'running') break;
      if (t.events.some((e) => e.type === 'news')) {
        for (const o of api.getPlayerView(s).myOrders) submit({ kind: 'cancel', orderId: o.id });
        nextQuote = at + policy.newsPauseSec * 1_000;
      } else if (at >= nextQuote) {
        quote();
        nextQuote = at + policy.requoteEverySec * 1_000;
      }
    }
  }
  s = must(api.advanceUntil(s, durationMs));
  const result = api.finish(s);
  const view = api.getPlayerView(s);
  const playerBuys = (f: Fill) => (f.makerActorId === PLAYER_ACTOR_ID ? f.aggressorSide === 'sell' : f.aggressorSide === 'buy');
  const bought = view.myFills.filter(playerBuys).reduce((t, f) => t + (f.quantity as number), 0);
  const sold = view.myFills.filter((f) => !playerBuys(f)).reduce((t, f) => t + (f.quantity as number), 0);
  return {
    result,
    state: s,
    outcome: {
      policy: policy.name,
      seed,
      fills: result.fillCount,
      boughtUnits: bought,
      soldUnits: sold,
      finalPosition: result.finalPortfolio.position as number,
      pnlMinor: result.valuation.pnlMinor as number,
      rejections,
      finalEventDigest: result.finalEventDigest,
    },
  };
}

/**
 * The same quoting loop through the game adapter, as the app plays it, so the
 * debrief can be computed from a real snapshot (no news handling).
 */
export function playPolicyThroughAdapter(mode: GameMode, seed: string, policy: QuotePolicy): { snapshot: RunSnapshot; result: RunResult } {
  const api = createEngine(mode.engineOptions);
  const created = api.createRun(mode.scenario, seed);
  if (isRejection(created)) throw new Error(`policy: ${created.code}`);
  const adapter = createGameAdapter(api, must(api.start(created)));
  const durationMs = mode.scenario.durationVirtualSec * 1_000;
  const start = mode.scenario.portfolio.initialInventory;
  let n = 0;
  for (let at = 1_000; at < durationMs && policy.halfSpreadTicks !== null; at += policy.requoteEverySec * 1_000) {
    adapter.advanceTo(at);
    const view = adapter.getView();
    if (view.status !== 'running') break;
    for (const o of view.myOrders) adapter.dispatch({ kind: 'cancel', orderId: o.id });
    const pos = (view.portfolio.position as number) - start;
    const mark = (view.markTicks as number) - Math.round((policy.skewTicksPerUnit ?? 0) * pos);
    const band = policy.inventoryBand ?? Infinity;
    if (pos < band) adapter.dispatch({ kind: 'place_limit', orderId: `b${n}` as OrderId, side: 'buy', priceTicks: (mark - policy.halfSpreadTicks) as PriceTicks, quantity: policy.size as Quantity });
    if (pos > -band) adapter.dispatch({ kind: 'place_limit', orderId: `a${n}` as OrderId, side: 'sell', priceTicks: (mark + policy.halfSpreadTicks) as PriceTicks, quantity: policy.size as Quantity });
    n += 1;
  }
  adapter.advanceTo(durationMs);
  return { snapshot: adapter.getSnapshot(), result: adapter.finish() };
}
