/**
 * Reference bots and benchmark comparisons (TASK-6.3).
 *
 * A bot decides from the public player view only (`PublicRunView`): the same
 * book, prices, own orders and fills a human sees, at the same moment. It
 * never receives the snapshot, the reveal or any future event, so it cannot
 * use hidden or future information. Bots run on the real engine with the same
 * scenario, seed and command delay as the player: the exogenous tape (value
 * path, news, when other traders act) is identical, but other traders react to
 * the book, so fills are not a scientific counterfactual of the player's run.
 */
import type { MarketSample, RunSnapshot } from '../../app/adapter';
import { createGameAdapter } from '../../app/gameAdapter';
import { createEngine, isRejection } from '../../core/sim';
import type { OrderId, PlayerAction, PriceTicks, PublicRunView, Quantity, RunResult, ScenarioDefinition } from '../../core/types';
import { fillRows } from '../account/account';
import { metricsOfRun } from '../analytics/fromRun';
import type { Measure } from '../analytics/metrics';
import type { GameMode } from '../play/modes';
import { orderStats } from '../result/debrief';

export interface Bot {
  readonly id: 'passive' | 'inventory';
  readonly name: string;
  readonly description: string;
  /** Seconds between decisions. */
  readonly everySec: number;
  /** Commands for this moment, from the public view alone. `n` numbers the decision for order ids. */
  decide(view: PublicRunView, startInventory: number, n: number): readonly PlayerAction[];
}

const cancelAll = (view: PublicRunView): PlayerAction[] => view.myOrders.map((o) => ({ kind: 'cancel', orderId: o.id }));
const limit = (id: string, side: 'buy' | 'sell', price: number, quantity: number): PlayerAction => ({ kind: 'place_limit', orderId: id as OrderId, side, priceTicks: price as PriceTicks, quantity: quantity as Quantity });

/** Fixed spread around the public price, one unit a side, ignoring inventory. */
export const PASSIVE_BOT: Bot = {
  id: 'passive',
  name: 'Fixed-spread bot',
  description: 'Every 10 seconds cancels its orders and quotes 1 unit 4 ticks either side of the public price, whatever it holds.',
  everySec: 10,
  decide: (view, _start, n) => [...cancelAll(view), limit(`pb${n}`, 'buy', view.markTicks - 4, 1), limit(`pa${n}`, 'sell', view.markTicks + 4, 1)],
};

/** Same spread, but leans its prices against its inventory and stops adding beyond a band. */
export const INVENTORY_BOT: Bot = {
  id: 'inventory',
  name: 'Inventory-aware bot',
  description: 'Every 10 seconds quotes 1 unit 4 ticks either side of the public price, moved 1 tick against each unit it holds beyond its start, and stops buying (or selling) 4 units away from its start.',
  everySec: 10,
  decide: (view, start, n) => {
    const away = view.portfolio.position - start;
    const centre = view.markTicks - away;
    const out = cancelAll(view);
    if (away < 4) out.push(limit(`ib${n}`, 'buy', centre - 4, 1));
    if (away > -4) out.push(limit(`ia${n}`, 'sell', centre + 4, 1));
    return out;
  },
};

export const BOTS: readonly Bot[] = [PASSIVE_BOT, INVENTORY_BOT];

/** A bot that never trades: the "do nothing" baseline. */
export const IDLE_BOT: Bot = { id: 'passive', name: 'No action', description: 'Places no orders.', everySec: 10, decide: () => [] };

export interface BotRun {
  readonly result: RunResult;
  readonly events: RunSnapshot['events'];
  readonly samples: readonly MarketSample[];
  /** The public views the bot decided from, in order (for audits). */
  readonly decisions: readonly { readonly view: PublicRunView; readonly actions: readonly PlayerAction[] }[];
}

/** Run a bot on the real engine with the player's scenario, seed, delay and, if given, the player's end time. */
export function runBot(mode: GameMode, seed: string, bot: Bot, endAtMs?: number): BotRun {
  const api = createEngine(mode.engineOptions);
  const created = api.createRun(mode.scenario, seed);
  if (isRejection(created)) throw new Error(`benchmark: ${created.message}`);
  const started = api.start(created);
  if (started.rejection !== null) throw new Error(`benchmark: ${started.rejection.message}`);
  const adapter = createGameAdapter(api, started.state, { latencyMs: mode.latencyMs });
  const durationMs = mode.scenario.durationVirtualSec * 1_000;
  const end = Math.min(durationMs, endAtMs ?? durationMs);
  const decisions: { view: PublicRunView; actions: readonly PlayerAction[] }[] = [];
  let n = 0;
  for (let at = 1_000; at < end; at += bot.everySec * 1_000) {
    adapter.advanceTo(at);
    // The bot sees only this: the public view at this moment.
    const view = adapter.getView();
    if (view.status !== 'running') break;
    const actions = bot.decide(view, mode.scenario.portfolio.initialInventory, n);
    n += 1;
    decisions.push({ view, actions });
    for (const a of actions) adapter.dispatch(a);
  }
  adapter.advanceTo(end);
  if (adapter.getView().status === 'running') adapter.end();
  const snapshot = adapter.getSnapshot();
  return { result: adapter.finish(), events: snapshot.events, samples: snapshot.samples, decisions };
}

/** Results kept apart on purpose (6.3.3): no single number mixes money, risk and time in the market. */
export interface ScoreVector {
  readonly pnlMinor: number;
  /** Largest distance from the starting units. */
  readonly maxAbsChange: number;
  /** Time-weighted average distance from the starting units. */
  readonly averageAbsChange: number;
  /** Share of the session with both a buy and a sell order resting, 0 to 1. */
  readonly quoteAvailability: number;
}

export function scoreVector(events: RunSnapshot['events'], samples: readonly MarketSample[], result: RunResult, scenario: ScenarioDefinition): ScoreVector {
  const m = metricsOfRun(events, samples, result, scenario);
  const stats = orderStats(events, result.endedAtMs, fillRows(events, scenario));
  return {
    pnlMinor: result.valuation.pnlMinor,
    maxAbsChange: m.inventory.available ? m.inventory.value.maxAbsChange : 0,
    averageAbsChange: m.inventory.available ? m.inventory.value.timeWeightedAbsChange : 0,
    quoteAvailability: result.endedAtMs === 0 ? 0 : stats.twoSidedMs / result.endedAtMs,
  };
}

/**
 * Normalization across scenarios of different difficulty (6.3.4), all from
 * the same scenario version, seed and end time:
 * - result position: (player - no action) / (best bot - no action); 0 is the
 *   no-action result and 1 the better bot. Unavailable when the bots beat
 *   doing nothing by less than MIN_BAND_TICKS ticks of one unit, because then
 *   the scale would magnify noise.
 * - exposure: largest distance from the starting units / the scenario's
 *   position limit.
 * - quote availability is already a share of the session.
 */
export const MIN_BAND_TICKS = 10;

export interface Normalized {
  readonly resultPosition: Measure<number>;
  readonly exposureShareOfLimit: number;
  readonly quoteAvailability: number;
}

export interface BenchmarkComparison {
  readonly player: ScoreVector;
  readonly idle: ScoreVector;
  readonly bots: readonly { readonly bot: Bot; readonly vector: ScoreVector }[];
  readonly normalized: Normalized;
}

export function normalize(player: ScoreVector, idle: ScoreVector, bots: readonly ScoreVector[], scenario: ScenarioDefinition): Normalized {
  const best = Math.max(...bots.map((b) => b.pnlMinor));
  const band = best - idle.pnlMinor;
  const minBand = MIN_BAND_TICKS * scenario.asset.tickValueMinor;
  return {
    resultPosition:
      bots.length === 0 || band < minBand
        ? { available: false, reason: `On this market the reference bots did not beat doing nothing by at least ${MIN_BAND_TICKS} ticks, so a relative result would mostly show noise.` }
        : { available: true, value: (player.pnlMinor - idle.pnlMinor) / band },
    exposureShareOfLimit: player.maxAbsChange / scenario.portfolio.maxAbsInventory,
    quoteAvailability: player.quoteAvailability,
  };
}

/** Benchmark a finished run against the bots on the same seed and end time. */
export function compareWithBenchmarks(mode: GameMode, player: { readonly events: RunSnapshot['events']; readonly samples: readonly MarketSample[]; readonly result: RunResult }): BenchmarkComparison {
  const { scenario } = mode;
  const vectorOf = (r: BotRun) => scoreVector(r.events, r.samples, r.result, scenario);
  const playerVector = scoreVector(player.events, player.samples, player.result, scenario);
  const idle = vectorOf(runBot(mode, player.result.seed, IDLE_BOT, player.result.endedAtMs));
  const bots = BOTS.map((bot) => ({ bot, vector: vectorOf(runBot(mode, player.result.seed, bot, player.result.endedAtMs)) }));
  return { player: playerVector, idle, bots, normalized: normalize(playerVector, idle, bots.map((b) => b.vector), scenario) };
}
