/**
 * Reference policies (TASK-4.2, moved into the app for TASK-5.4): simple,
 * scripted players that run on the real engine. Tests use them for scenario
 * fixtures, balance checks and walkthroughs; the timed decision exam uses one
 * as its strategy baseline. Results come from actual fills, never invented numbers.
 */
import type { RunSnapshot } from './adapter';
import { createGameAdapter } from './gameAdapter';
import { createEngine, isRejection, type RunReveal } from '../core/sim';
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
  /** Change the distance from the mark at these virtual times (a player who adapts to known regimes). */
  readonly halfSpreadFrom?: ReadonlyArray<{ readonly fromMs: number; readonly halfSpreadTicks: number }>;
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

/**
 * Play a policy through the game adapter, exactly as the app does: the
 * scenario's command delay applies (S08), and the result comes from the same
 * engine run a player would get from the run link with this seed.
 */
export function playPolicy(mode: GameMode, seed: string, policy: QuotePolicy, api: EngineApi = createEngine(mode.engineOptions)): { result: RunResult; outcome: PolicyOutcome; snapshot: RunSnapshot; reveal: RunReveal | null } {
  const created = api.createRun(mode.scenario, seed);
  if (isRejection(created)) throw new Error(`policy: ${created.code}`);
  const adapter = createGameAdapter(api, must(api.start(created)), { latencyMs: mode.latencyMs });
  const durationMs = mode.scenario.durationVirtualSec * 1_000;
  const start = mode.scenario.portfolio.initialInventory;
  const rejections: string[] = [];
  let n = 0;
  const submit = (action: PlayerAction) => {
    const rejection = adapter.dispatch(action);
    if (rejection !== null) rejections.push(`${action.kind}:${rejection.code}`);
  };
  const advance = (at: number) => {
    const rejection = adapter.advanceTo(at);
    if (rejection !== null) throw new Error(`policy: unexpected ${rejection.code}`);
  };
  const quote = () => {
    const view = adapter.getView();
    for (const o of view.myOrders) submit({ kind: 'cancel', orderId: o.id });
    if (policy.halfSpreadTicks === null) return;
    const half = (policy.halfSpreadFrom ?? []).reduce((h, r) => (r.fromMs <= view.now ? r.halfSpreadTicks : h), policy.halfSpreadTicks);
    const pos = (view.portfolio.position as number) - start;
    const mark = (view.markTicks as number) - Math.round((policy.skewTicksPerUnit ?? 0) * pos);
    const band = policy.inventoryBand ?? Infinity;
    if (pos < band) submit({ kind: 'place_limit', orderId: `b${n}` as OrderId, side: 'buy', priceTicks: (mark - half) as PriceTicks, quantity: policy.size as Quantity });
    if (pos > -band) submit({ kind: 'place_limit', orderId: `a${n}` as OrderId, side: 'sell', priceTicks: (mark + half) as PriceTicks, quantity: policy.size as Quantity });
    n += 1;
  };
  if (policy.newsPauseSec === undefined) {
    for (let at = 1_000; at < durationMs && policy.halfSpreadTicks !== null; at += policy.requoteEverySec * 1_000) {
      advance(at);
      if (adapter.getView().status !== 'running') break;
      quote();
    }
  } else {
    // Second by second, as a watchful player would: news cancels everything at once.
    let nextQuote = 1_000;
    for (let at = 1_000; at < durationMs && policy.halfSpreadTicks !== null; at += 1_000) {
      const seen = adapter.getSnapshot().events.length;
      advance(at);
      if (adapter.getView().status !== 'running') break;
      if (adapter.getSnapshot().events.slice(seen).some((e) => e.type === 'news')) {
        // Cancel what the market has, and anything still on its way.
        const waiting = adapter.getSnapshot().pending.flatMap((p) => (p.action.kind === 'place_limit' ? [p.action.orderId] : []));
        for (const o of adapter.getView().myOrders) submit({ kind: 'cancel', orderId: o.id });
        for (const orderId of waiting) submit({ kind: 'cancel', orderId });
        nextQuote = at + policy.newsPauseSec * 1_000;
      } else if (at >= nextQuote) {
        quote();
        nextQuote = at + policy.requoteEverySec * 1_000;
      }
    }
  }
  advance(durationMs);
  const snapshot = adapter.getSnapshot();
  for (const d of snapshot.delivered) if (d.rejection !== null) rejections.push(`${d.action.kind}:${d.rejection.code}`);
  const result = adapter.finish();
  const view = snapshot.view;
  const playerBuys = (f: Fill) => (f.makerActorId === PLAYER_ACTOR_ID ? f.aggressorSide === 'sell' : f.aggressorSide === 'buy');
  const bought = view.myFills.filter(playerBuys).reduce((t, f) => t + (f.quantity as number), 0);
  const sold = view.myFills.filter((f) => !playerBuys(f)).reduce((t, f) => t + (f.quantity as number), 0);
  return {
    result,
    snapshot,
    reveal: adapter.reveal(),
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

/** The same run, for tests that read the debrief from the adapter snapshot. */
export function playPolicyThroughAdapter(mode: GameMode, seed: string, policy: QuotePolicy): { snapshot: RunSnapshot; result: RunResult } {
  const { snapshot, result } = playPolicy(mode, seed, policy);
  return { snapshot, result };
}
