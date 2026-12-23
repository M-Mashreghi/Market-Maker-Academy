/**
 * Seeded replay golden cases (TASK-1.9.1). Pure: runs unchanged in Node
 * (Vitest) and in Chromium (Playwright bundles this file), so both
 * environments must reproduce the pinned digests in replay-golden.json.
 *
 * Each case derives a scenario variant, a player script and an advance cadence
 * from its own PRNG stream, plays the run, then replays it from the action log.
 */
import scenarioS01 from '../../examples/scenario-S01.json';
import { deriveStream, nextIntBelow, type PrngState } from '../core/engine/prng';
import { createEngine, isRejection, replayRun, type EngineOptions } from '../core/sim';
import type { BasisPoints, EngineApi, OrderId, PlayerAction, PriceTicks, Quantity, RunState, ScenarioDefinition, Transition, RunResult } from '../core/types';

export const GOLDEN_CASE_COUNT = 100;

const S01 = scenarioS01 as ScenarioDefinition;

export interface Variant {
  readonly name: string;
  readonly scenario: ScenarioDefinition;
  readonly options: EngineOptions;
}

export const GOLDEN_VARIANTS: readonly Variant[] = [
  { name: 'calm', scenario: S01, options: {} },
  {
    name: 'informed-fees',
    scenario: {
      ...S01,
      id: 'S91',
      eventModel: { type: 'mixed', activityPerMinute: 30, volatilityTicks: 6 },
      agents: [...S01.agents, { type: 'inventory_maker', count: 1 }, { type: 'informed_trader', count: 1 }],
    },
    options: {
      fees: { makerBps: 5 as BasisPoints, takerBps: 15 as BasisPoints },
      shocks: [{ id: 'secret', atMs: 40_000, deltaTicks: 35, headline: 'Private upgrade', visibility: 'private' }],
    },
  },
  {
    name: 'storm-shorts',
    scenario: {
      ...S01,
      id: 'S92',
      durationVirtualSec: 90,
      portfolio: { ...S01.portfolio, initialInventory: 0, maxAbsInventory: 15, shortAllowed: true },
      eventModel: { type: 'shock', activityPerMinute: 60, volatilityTicks: 12 },
      agents: [
        { type: 'noise_taker', count: 6 },
        { type: 'uninformed_maker', count: 2 },
      ],
    },
    options: { shocks: [{ id: 'crash', atMs: 45_000, deltaTicks: -60, headline: 'Public downgrade', visibility: 'public' }] },
  },
];

export interface GoldenOutcome {
  readonly index: number;
  readonly variant: string;
  readonly seed: string;
  readonly actions: number;
  readonly rejections: number;
  readonly playerFills: number;
  readonly endedAtMs: number;
  readonly finalEventDigest: string;
  readonly finalResultDigest: string;
  readonly replayEventDigest: string;
  readonly replayResultDigest: string;
}

class Dice {
  constructor(private state: PrngState) {}
  below(bound: number): number {
    const d = nextIntBelow(this.state, bound);
    this.state = d.state;
    return d.value;
  }
}

function must(t: Transition): RunState {
  if (t.rejection !== null) throw new Error(`golden: unexpected ${t.rejection.code}`);
  return t.state;
}

function makeAction(dice: Dice, api: EngineApi, s: RunState, n: number, placed: string[], scenario: ScenarioDefinition): PlayerAction {
  const view = api.getPlayerView(s);
  const mid = Math.floor(((view.bids[0]?.priceTicks ?? scenario.asset.initialMidTicks) + (view.asks[0]?.priceTicks ?? scenario.asset.initialMidTicks)) / 2);
  const side = dice.below(2) === 0 ? 'buy' : 'sell';
  const quantity = (1 + dice.below(5)) as Quantity;
  const id = `g${n}` as OrderId;
  const roll = dice.below(10);
  if (roll <= 3) {
    const placedId = id;
    placed.push(placedId);
    return { kind: 'place_limit', orderId: placedId, side, priceTicks: (mid + dice.below(21) - 10) as PriceTicks, quantity };
  }
  if (roll <= 6) return { kind: 'place_market', orderId: id, side, quantity };
  if (roll <= 8) return { kind: 'cancel', orderId: (placed.length > 0 ? placed[dice.below(placed.length)] : 'ghost') as OrderId };
  // Deliberately invalid commands: their rejections must replay identically too.
  const bad = dice.below(4);
  if (bad === 0) return { kind: 'place_limit', orderId: id, side, priceTicks: (mid + 0.5) as PriceTicks, quantity };
  if (bad === 1) return { kind: 'place_market', orderId: id, side, quantity: 0 as Quantity };
  if (bad === 2) return { kind: 'place_market', orderId: (placed[0] ?? 'g0') as OrderId, side, quantity };
  return { kind: 'place_limit', orderId: id, side: 'buy', priceTicks: mid as PriceTicks, quantity: 40 as Quantity };
}

/** Advance to `target` with the case's cadence (chunks, optional pauses, or single tape items). */
function stepTo(api: EngineApi, s0: RunState, target: number, cadence: { chunk: number; pauseEvery: number; items: number }): RunState {
  let s = s0;
  if (cadence.items > 0) {
    while (api.getPlayerView(s).status === 'running' && api.getPlayerView(s).now < target - (cadence.items + 1) * 1_000) s = must(api.advance(s, cadence.items));
  }
  let i = 0;
  while (api.getPlayerView(s).status === 'running' && api.getPlayerView(s).now < target) {
    s = must(api.advanceUntil(s, Math.min(target, api.getPlayerView(s).now + cadence.chunk)));
    i += 1;
    if (cadence.pauseEvery > 0 && i % cadence.pauseEvery === 0 && api.getPlayerView(s).status === 'running') s = must(api.resume(must(api.pause(s))));
  }
  return s;
}

/** Play case `index` live and return what a replay needs (also used by the replay timeline tests). */
export function playGoldenCase(index: number): { readonly variant: Variant; readonly seed: string; readonly result: RunResult; readonly rejections: number } {
  const rng = deriveStream('mma-golden-v1', `case/${index}`);
  if (!rng.ok) throw new Error('golden: stream');
  const dice = new Dice(rng.value);
  const variant = GOLDEN_VARIANTS[index % GOLDEN_VARIANTS.length] as Variant;
  const { scenario, options } = variant;
  const api = createEngine(options);
  const seed = `golden-${index}`;
  const created = api.createRun(scenario, seed);
  if (isRejection(created)) throw new Error(`golden: ${created.code}`);
  const durationMs = scenario.durationVirtualSec * 1_000;
  const cadence = { chunk: [16, 100, 1_000, 7_000][dice.below(4)] ?? 1_000, pauseEvery: dice.below(4), items: dice.below(3) === 0 ? 1 + dice.below(5) : 0 };
  const times = Array.from({ length: dice.below(10) }, () => 1_000 + dice.below(durationMs - 2_000)).sort((a, b) => a - b);
  const earlyEnd = dice.below(4) === 0 ? (times.at(-1) ?? 1_000) + dice.below(1_000) : null;

  let s = must(api.start(created));
  const placed: string[] = [];
  let rejections = 0;
  times.forEach((at, n) => {
    s = stepTo(api, s, at, cadence);
    const t = api.submitAction(s, makeAction(dice, api, s, n, placed, scenario));
    if (t.rejection) rejections += 1;
    s = t.state;
  });
  s = stepTo(api, s, earlyEnd ?? durationMs, cadence);
  return { variant, seed, result: api.finish(s), rejections };
}

export function runGoldenCase(index: number): GoldenOutcome {
  const { variant, seed, result, rejections } = playGoldenCase(index);
  const { scenario, options } = variant;
  const api = createEngine(options);
  const replay = replayRun({ scenario, seed, engineVersion: api.engineVersion, actionLog: result.actionLog, endedAtMs: result.endedAtMs, endTapeCursor: result.endTapeCursor }, options);
  if (isRejection(replay)) throw new Error(`golden: replay rejected ${replay.code}`);
  return {
    index,
    variant: variant.name,
    seed,
    actions: result.actionLog.length,
    rejections,
    playerFills: result.fillCount,
    endedAtMs: result.endedAtMs,
    finalEventDigest: result.finalEventDigest,
    finalResultDigest: result.finalResultDigest,
    replayEventDigest: replay.finalEventDigest,
    replayResultDigest: replay.finalResultDigest,
  };
}

export function runAllGoldenCases(): GoldenOutcome[] {
  return Array.from({ length: GOLDEN_CASE_COUNT }, (_, i) => runGoldenCase(i));
}
