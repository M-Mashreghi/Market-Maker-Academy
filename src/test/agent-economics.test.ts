/**
 * Economic regression tests for the simulated traders (ADR-0009): quoting
 * sensibly must pay better than quoting absurdly, prices must stay believable,
 * and informed trading must cost a market maker something.
 */
import { describe, expect, it } from 'vitest';
import { createGameAdapter, submitQuote } from '../app/gameAdapter';
import { createEngine, inspectRun, isRejection } from '../core/sim';
import { PLAYER_ACTOR_ID, type RunState, type ScenarioDefinition, type Transition } from '../core/types';
import { findMode, GAME_MODES, type GameMode } from '../features/play/modes';

const SEEDS = 40;
const REQUOTE_MS = 10_000;
const MARKOUT_MS = 30_000;
const seeds = Array.from({ length: SEEDS }, (_, i) => `economics-${i}`);
const median = (values: readonly number[]) => [...values].sort((a, b) => a - b)[values.length >> 1] as number;
const mean = (values: readonly number[]) => values.reduce((n, v) => n + v, 0) / values.length;

function modeOf(id: string): GameMode {
  const mode = findMode(id);
  if (mode === undefined) throw new Error(id);
  return mode;
}

function start(scenario: ScenarioDefinition, mode: GameMode, seed: string) {
  const api = createEngine(mode.engineOptions);
  const created = api.createRun(scenario, seed);
  if (isRejection(created)) throw new Error(created.code);
  return { api, state: api.start(created).state, endMs: scenario.durationVirtualSec * 1_000 };
}

function idle(mode: GameMode, seed: string, scenario = mode.scenario): { state: RunState; pnl: number } {
  const { api, state, endMs } = start(scenario, mode, seed);
  const done = api.advanceUntil(state, endMs).state;
  return { state: done, pnl: api.finish(done).valuation.pnlMinor };
}

/** Requote two units `half` ticks either side of the public mark every ten seconds. */
function quoteAllSession(mode: GameMode, seed: string, half: number) {
  const { api, state, endMs } = start(mode.scenario, mode, seed);
  // Keep the latest engine state, so a test can see who traded (the player view hides it).
  let last = state;
  const keep = (t: Transition) => {
    last = t.state;
    return t;
  };
  const adapter = createGameAdapter({ ...api, submitAction: (...a) => keep(api.submitAction(...a)), advance: (...a) => keep(api.advance(...a)), advanceUntil: (...a) => keep(api.advanceUntil(...a)) }, state);
  for (let t = 0, n = 1; t < endMs; t += REQUOTE_MS, n += 1) {
    for (const o of adapter.getView().myOrders) adapter.dispatch({ kind: 'cancel', orderId: o.id });
    const mark = adapter.getView().markTicks;
    submitQuote(adapter, { bid: mark - half, ask: mark + half, size: 2 }, n);
    adapter.advanceTo(t + REQUOTE_MS);
  }
  const result = adapter.finish();
  const { samples } = adapter.getSnapshot();
  return { pnl: result.valuation.pnlMinor, fills: result.fillCount, samples, events: inspectRun(last).events };
}

describe('quote distance', () => {
  it('in Classic a sensible tight quote earns more than an absurdly wide one (median against doing nothing)', () => {
    const classic = modeOf('classic');
    const edge = (half: number) => median(seeds.map((seed) => quoteAllSession(classic, seed, half).pnl - idle(classic, seed).pnl));
    const tight = edge(3);
    expect(tight).toBeGreaterThan(0);
    for (const absurd of [100, 500, 5_000]) expect(tight, `half-spread ${absurd}`).toBeGreaterThan(edge(absurd));
  });

  it.each(GAME_MODES.map((m) => [m.id, m] as const))('%s: nobody trades with an absurd quote, and it does not change the value of inventory', (_id, mode) => {
    for (const seed of seeds.slice(0, 20)) {
      for (const half of [500, 5_000]) {
        const run = quoteAllSession(mode, seed, half);
        expect(run.fills, `${seed} at ${half}`).toBe(0);
        expect(run.pnl, `${seed} at ${half}`).toBe(idle(mode, seed).pnl);
      }
    }
  });
});

describe('inventory maker and informed trader', () => {
  const informed = modeOf('informed');
  const without = (type: string): ScenarioDefinition => ({ ...informed.scenario, agents: informed.scenario.agents.filter((a) => a.type !== type) });

  it('Informed Traders uses both agents', () => {
    expect(informed.scenario.agents.map((a) => a.type)).toEqual(expect.arrayContaining(['inventory_maker', 'informed_trader']));
  });

  it.each([
    ['with informed flow', informed.scenario],
    ['without informed flow', without('informed_trader')],
  ] as const)('every trade on 100 seeds stays within 150 ticks of the start %s', (_name, scenario) => {
    for (let i = 0; i < 100; i += 1) {
      const { state } = idle(informed, `bounds-${i}`, scenario);
      const prices = inspectRun(state).events.flatMap((e) => (e.type === 'fill' ? [e.fill.priceTicks as number] : []));
      expect(prices.length).toBeGreaterThan(5);
      expect(Math.max(...prices.map((p) => Math.abs(p - scenario.asset.initialMidTicks))), `seed bounds-${i}`).toBeLessThan(150);
    }
  });

  it('informed flow is measurable adverse selection: 30 seconds after a fill the price has moved against the player', () => {
    const byTaker = new Map<string, number[]>();
    for (const seed of seeds) {
      const { events, samples } = quoteAllSession(informed, seed, 2);
      for (const e of events) {
        if (e.type !== 'fill' || e.fill.makerActorId !== PLAYER_ACTOR_ID) continue;
        const later = samples.filter((s) => s.at <= e.fill.at + MARKOUT_MS).at(-1);
        if (later === undefined) continue;
        const taker = (e.fill.takerActorId as string).replace(/-\d+$/, '');
        byTaker.set(taker, [...(byTaker.get(taker) ?? []), (later.markTicks - e.fill.priceTicks) * (e.fill.aggressorSide === 'sell' ? 1 : -1)]);
      }
    }
    const [toInformed, toNoise] = [byTaker.get('informed-trader') ?? [], byTaker.get('noise-taker') ?? []];
    expect(Math.min(toInformed.length, toNoise.length)).toBeGreaterThan(100);
    expect(mean(toInformed)).toBeLessThan(-2);
    expect(mean(toNoise)).toBeGreaterThan(0);
  });
});
