import { describe, expect, it } from 'vitest';
import scenarioS01 from '../../../examples/scenario-S01.json';
import { acceptOrder, DEFAULT_INSTRUMENT_RULES, validateOrderRequest } from '../domain/orders';
import { unwrap } from '../domain/result';
import { eventSeq, virtualTimeMs } from '../domain/units';
import { deriveStream, type PrngState } from '../engine/prng';
import { fairValueConfigFromScenario, generateFairValuePath, validateFairValueConfig, type FairValueConfig, type MarketEvent } from '../market/fairValue';
import { EMPTY_BOOK, cancelOrder, submitOrder, type OrderBook } from '../orderbook/book';
import { applyFill, createLedger, fillFromExecution, openAccount, ZERO_FEES, type Account, type Ledger } from '../portfolio/ledger';
import type { ActorId, FillId, OrderId, PriceTicks, ScenarioDefinition, TickValueMinor } from '../types';
import { agentsFromScenario, decide, defaultParams, publicAnchor, wakeSchedule, type AgentIntent, type AgentObservation, type AgentSpec } from './agents';
import { observeFor } from './observe';
import { createEngine } from '../sim';

const scenario = scenarioS01 as ScenarioDefinition;
const fvConfig = (shocks: FairValueConfig['shocks'] = []): FairValueConfig => {
  const r = validateFairValueConfig({ initialTicks: 10_000, minTicks: 9_000, maxTicks: 11_000, stepIntervalMs: 1_000, durationMs: 60_000, meanReversionPerMille: 0, driftPerMille: 0, regimes: [{ fromMs: 0, volatilityTicks: 0 }], shocks });
  if (!r.ok) throw new Error(r.problems.join());
  return r.value;
};

const informed: AgentSpec = { id: 'informed-trader-1', type: 'informed_trader', params: defaultParams('informed_trader', 16, 1) };
const maker: AgentSpec = { id: 'uninformed-maker-1', type: 'uninformed_maker', params: defaultParams('uninformed_maker', 16, 1) };

/**
 * Minimal agents-only harness: wakes in (time, agent index) order, intents go
 * through validation, the book and the ledger. (The full orchestrator with risk
 * checks is TASK-1.8.)
 */
function runAgents(seed: string, agents: readonly AgentSpec[], path: readonly MarketEvent[], durationMs = 60_000): string[] {
  const tv = 1 as TickValueMinor;
  let ledger: Ledger = createLedger(tv);
  for (const a of agents) ledger = unwrap(openAccount(ledger, a.id as ActorId, 1_000_000_000, 10_000, 10_000 as PriceTicks));
  let book: OrderBook = EMPTY_BOOK;
  const decideRng = new Map<string, PrngState>(agents.map((a) => [a.id, unwrap(deriveStream(seed, `agent/${a.id}/decide`))]));
  const wakes = agents.flatMap((a, index) => wakeSchedule(a, unwrap(deriveStream(seed, `agent/${a.id}/wake`)), durationMs).map((at) => ({ at, index, agent: a })));
  wakes.sort((x, y) => x.at - y.at || x.index - y.index);
  const log: string[] = [];
  let seq = 0;
  let lastTrade: number | null = null;
  let counter = 0;
  for (const wake of wakes) {
    const obs = observeFor(wake.agent, { now: wake.at, book, account: ledger.accounts[wake.agent.id] as Account, reservedCashMinor: 0, lastTradeTicks: lastTrade, lastTradeQuotedAt: wake.at, referenceTicks: 10_000, targetPosition: 10_000, fairValuePath: path });
    const d = decide(wake.agent, obs, decideRng.get(wake.agent.id) as PrngState);
    decideRng.set(wake.agent.id, d.rng);
    for (const intent of d.intents) {
      if (intent.kind === 'cancel') {
        const r = cancelOrder(book, intent.orderId as OrderId, wake.agent.id as ActorId);
        if (r.ok) book = r.value.book;
        log.push(`${wake.at} ${wake.agent.id} cancel ${intent.orderId} ${r.ok ? 'ok' : r.rejection.code}`);
        continue;
      }
      counter += 1;
      seq += 1;
      const raw = { ...intent, id: `${wake.agent.id}:${counter}`, actorId: wake.agent.id };
      const spec = validateOrderRequest(DEFAULT_INSTRUMENT_RULES, raw);
      if (!spec.ok) {
        log.push(`${wake.at} ${wake.agent.id} rejected ${spec.rejection.code}`);
        continue;
      }
      const out = submitOrder(book, acceptOrder(spec.value, unwrap(eventSeq(seq)), unwrap(virtualTimeMs(wake.at))));
      if (!out.ok) {
        log.push(`${wake.at} ${wake.agent.id} rejected ${out.rejection.code}`);
        continue;
      }
      book = out.value.book;
      log.push(`${wake.at} ${wake.agent.id} ${intent.kind} ${intent.side} ${intent.quantity}${intent.kind === 'limit' ? `@${intent.priceTicks}` : ''}`);
      for (const e of out.value.executions) {
        seq += 1;
        const fill = unwrap(fillFromExecution(e, `F${seq}` as FillId, unwrap(eventSeq(seq)), unwrap(virtualTimeMs(wake.at)), ZERO_FEES, tv));
        ledger = unwrap(applyFill(ledger, fill));
        lastTrade = e.priceTicks;
        log.push(`${wake.at} fill ${e.makerActorId}<-${e.takerActorId} ${e.quantity}@${e.priceTicks}`);
      }
    }
  }
  return log;
}

describe('agent fixtures', () => {
  const agents = agentsFromScenario({ ...scenario, agents: [...scenario.agents, { type: 'inventory_maker', count: 1 }, { type: 'informed_trader', count: 1 }] });
  const path = generateFairValuePath(fvConfig([{ id: 'up', atMs: 20_000, deltaTicks: 40, headline: 'Private upgrade', visibility: 'private' }]), unwrap(deriveStream('agents-seed', 'fair-value')));

  it('builds stable ids from the scenario', () => {
    expect(agentsFromScenario(scenario).map((a) => a.id)).toEqual(['noise-taker-1', 'noise-taker-2', 'noise-taker-3', 'noise-taker-4', 'noise-taker-5', 'uninformed-maker-1']);
  });

  it('produce reproducible event streams for a fixed seed', () => {
    const a = runAgents('agents-seed', agents, path);
    expect(runAgents('agents-seed', agents, path)).toEqual(a);
    expect(a.filter((line) => line.includes(' fill ')).length).toBeGreaterThan(5);
    expect(runAgents('other-seed', agents, path)).not.toEqual(a);
  });

  it('noise taker arrival rate follows scenario activity and wake times are exogenous', () => {
    const taker = agentsFromScenario(scenario)[0] as AgentSpec;
    // 5 takers sharing 16 arrivals per minute -> mean 18,750 ms each.
    expect(taker.params.meanIntervalMs).toBe(18_750);
    const w1 = wakeSchedule(taker, unwrap(deriveStream('s', 'agent/x/wake')), 600_000);
    expect(w1).toEqual(wakeSchedule(taker, unwrap(deriveStream('s', 'agent/x/wake')), 600_000));
    expect(w1.length).toBeGreaterThan(20);
    for (let i = 1; i < w1.length; i += 1) {
      const gap = (w1[i] ?? 0) - (w1[i - 1] ?? 0);
      expect(gap).toBeGreaterThanOrEqual(9_375);
      expect(gap).toBeLessThanOrEqual(28_125);
    }
  });

  it('every intent is bounded in size and count', () => {
    for (const line of runAgents('bounds', agents, path)) {
      const m = /(market|limit) (buy|sell) (\d+)/.exec(line);
      if (m) expect(Number(m[3])).toBeLessThanOrEqual(5);
    }
  });
});

describe('information boundary', () => {
  const path = generateFairValuePath(fvConfig([{ id: 'up', atMs: 20_000, deltaTicks: 40, headline: 'Private upgrade', visibility: 'private' }]), unwrap(deriveStream('x', 'fair-value')));
  const ledger = unwrap(openAccount(createLedger(1 as TickValueMinor), 'informed-trader-1' as ActorId, 1_000, 0, 10_000 as PriceTicks));
  const ledger2 = unwrap(openAccount(ledger, 'uninformed-maker-1' as ActorId, 1_000, 0, 10_000 as PriceTicks));
  const inputs = (now: number, id: string) => ({ now, book: EMPTY_BOOK, account: ledger2.accounts[id] as never, reservedCashMinor: 0, lastTradeTicks: null, lastTradeQuotedAt: 0, referenceTicks: 10_000, targetPosition: 10_000, fairValuePath: path });

  it('uninformed agents get no signal and no fair value anywhere in their observation', () => {
    const obs = observeFor(maker, inputs(30_000, 'uninformed-maker-1'));
    expect(obs.signal).toBeNull();
    expect(JSON.stringify(obs)).not.toContain('10040');
  });

  it('the informed trader sees only the delayed past value, never the future', () => {
    // Shock at 20s; delay 2s: at 21s it still sees the pre-shock value, at 22s the new one.
    expect(observeFor(informed, inputs(21_000, 'informed-trader-1')).signal).toEqual({ fairValueTicks: 10_000, observedAtMs: 19_000 });
    expect(observeFor(informed, inputs(22_000, 'informed-trader-1')).signal).toEqual({ fairValueTicks: 10_040, observedAtMs: 20_000 });
    expect(observeFor(informed, inputs(1_000, 'informed-trader-1')).signal).toBeNull();
  });

  it('the informed trader buys when its signal is above the ask by the threshold and sells when below the bid', () => {
    const base: AgentObservation = { now: 0, bids: [{ priceTicks: 99, quantity: 5, freshQuantity: 5 }], asks: [{ priceTicks: 101, quantity: 5, freshQuantity: 5 }], lastTradeTicks: null, referenceTicks: 100, position: 0, targetPosition: 0, freeCashMinor: 1e6, myOrders: [], signal: null };
    const rng = unwrap(deriveStream('i', 'agent/informed-trader-1/decide'));
    expect(decide(informed, { ...base, signal: { fairValueTicks: 104, observedAtMs: 0 } }, rng).intents[0]).toMatchObject({ kind: 'market', side: 'buy' });
    expect(decide(informed, { ...base, signal: { fairValueTicks: 96, observedAtMs: 0 } }, rng).intents[0]).toMatchObject({ kind: 'market', side: 'sell' });
    expect(decide(informed, { ...base, signal: { fairValueTicks: 102, observedAtMs: 0 } }, rng).intents).toEqual([]);
    expect(decide(informed, base, rng).intents).toEqual([]);
  });

  it('makers requote around the public mid and the inventory maker skews against its position', () => {
    const obs: AgentObservation = { now: 0, bids: [{ priceTicks: 98, quantity: 1, freshQuantity: 1 }], asks: [{ priceTicks: 102, quantity: 1, freshQuantity: 1 }], lastTradeTicks: null, referenceTicks: 100, position: 0, targetPosition: 0, freeCashMinor: 1e6, myOrders: [{ id: 'old', side: 'buy', priceTicks: 90, remaining: 1, fresh: true }], signal: null };
    const rng = unwrap(deriveStream('m', 'agent/maker/decide'));
    const d = decide(maker, obs, rng);
    expect(d.intents[0]).toEqual({ kind: 'cancel', orderId: 'old' });
    const prices = (intents: readonly AgentIntent[]) => intents.flatMap((i) => (i.kind === 'limit' ? [i.priceTicks] : []));
    const [bid = 0, ask = 0] = prices(d.intents);
    expect(ask - bid).toBe(8);
    const invMaker: AgentSpec = { id: 'inventory-maker-1', type: 'inventory_maker', params: defaultParams('inventory_maker', 16, 1) };
    const flat = prices(decide(invMaker, obs, rng).intents);
    const long = prices(decide(invMaker, { ...obs, position: 4 }, rng).intents);
    expect(long[0]).toBe((flat[0] ?? 0) - 4);
  });
});

describe('price-sensitive takers (ADR-0009)', () => {
  const noise: AgentSpec = { id: 'noise-taker-1', type: 'noise_taker', params: { ...defaultParams('noise_taker', 16, 1), tradeChancePerMille: 1_000 } };
  const base: AgentObservation = { now: 0, bids: [], asks: [], lastTradeTicks: null, referenceTicks: 10_000, position: 1_000, targetPosition: 1_000, freeCashMinor: 1e9, myOrders: [], signal: null };
  const at = (distance: number, quantity = 5): AgentObservation => ({ ...base, bids: [{ priceTicks: 10_000 - distance, quantity, freshQuantity: quantity }], asks: [{ priceTicks: 10_000 + distance, quantity, freshQuantity: quantity }] });
  const tradesIn = (agent: AgentSpec, obs: AgentObservation) => {
    let rng = unwrap(deriveStream('tolerance', 'agent/x/decide'));
    const intents: AgentIntent[] = [];
    for (let i = 0; i < 400; i += 1) {
      const d = decide(agent, obs, rng);
      rng = d.rng;
      intents.push(...d.intents);
    }
    return intents;
  };

  it('trade less often the further the quote is, and never beyond the tolerance', () => {
    const counts = [1, 4, 8, 16, 17, 5_000].map((distance) => tradesIn(noise, at(distance)).length);
    expect(counts[0]).toBe(400);
    for (let i = 1; i < 4; i += 1) expect(counts[i]).toBeLessThan(counts[i - 1] as number);
    expect(counts[3]).toBeGreaterThan(0);
    expect(counts.slice(4)).toEqual([0, 0]);
  });

  it('size a market order to the acceptable depth, so it never walks into an absurd level', () => {
    const obs = { ...base, bids: [{ priceTicks: 9_999, quantity: 1, freshQuantity: 1 }, { priceTicks: 5_000, quantity: 50, freshQuantity: 50 }], asks: [{ priceTicks: 10_001, quantity: 1, freshQuantity: 1 }, { priceTicks: 15_000, quantity: 50, freshQuantity: 50 }] };
    const sizes = (agent: AgentSpec, o: AgentObservation) => new Set(tradesIn(agent, o).map((i) => (i.kind === 'market' ? i.quantity : 0)));
    expect(sizes(noise, obs)).toEqual(new Set([1]));
    expect(sizes(informed, { ...obs, signal: { fairValueTicks: 10_010, observedAtMs: 0 } })).toEqual(new Set([1]));
  });

  it('anchor beliefs partly on the starting price, so a chain of trades cannot run away', () => {
    expect(publicAnchor({ lastTradeTicks: null, referenceTicks: 10_000 })).toBe(10_000);
    let last = 10_000;
    for (let i = 0; i < 1_000; i += 1) last = publicAnchor({ lastTradeTicks: last, referenceTicks: 10_000 }) + noise.params.maxToleranceTicks;
    expect(last).toBeLessThanOrEqual(10_000 + 4 * noise.params.maxToleranceTicks);
  });
});

describe('inventory maker (ADR-0009)', () => {
  const invMaker: AgentSpec = { id: 'inventory-maker-1', type: 'inventory_maker', params: defaultParams('inventory_maker', 16, 1) };
  const rng = unwrap(deriveStream('inv', 'agent/inventory-maker-1/decide'));
  const base: AgentObservation = { now: 0, bids: [], asks: [], lastTradeTicks: null, referenceTicks: 10_000, position: 1_000, targetPosition: 1_000, freeCashMinor: 1e9, myOrders: [], signal: null };
  const bidOf = (obs: AgentObservation) => decide(invMaker, obs, rng).intents.flatMap((i) => (i.kind === 'limit' && i.side === 'buy' ? [i.priceTicks] : []))[0] as number;

  it('skews against the deviation from its starting inventory, up to a cap', () => {
    const flat = bidOf(base);
    expect(Math.abs(flat - (10_000 - invMaker.params.halfSpreadTicks))).toBeLessThanOrEqual(1);
    expect(bidOf({ ...base, position: 1_003 })).toBe(flat - 3);
    expect(bidOf({ ...base, position: 997 })).toBe(flat + 3);
    expect(bidOf({ ...base, position: 2_000 })).toBe(flat - invMaker.params.maxSkewTicks);
  });

  it('does not compound its skew when it requotes around its own orders', () => {
    const long = { ...base, position: 1_005 };
    const first = bidOf(long);
    const own = { ...long, bids: [{ priceTicks: first, quantity: 2, freshQuantity: 2 }], asks: [{ priceTicks: first + 6, quantity: 2, freshQuantity: 2 }], myOrders: [{ id: 'b', side: 'buy' as const, priceTicks: first, remaining: 2, fresh: true }, { id: 'a', side: 'sell' as const, priceTicks: first + 6, remaining: 2, fresh: true }] };
    expect(bidOf(own)).toBe(first);
  });

  it('is not dragged by an absurd quote in an otherwise empty book', () => {
    const absurd = { ...base, bids: [{ priceTicks: 1, quantity: 9, freshQuantity: 9 }], asks: [{ priceTicks: 10_010, quantity: 9, freshQuantity: 9 }] };
    expect(bidOf(absurd)).toBe(bidOf(base));
    expect(decide(maker, absurd, rng).intents).toEqual(decide(maker, base, rng).intents);
  });
});

describe('reading public headlines (ADR-0010)', () => {
  const shock = (visibility: 'public' | 'private') => generateFairValuePath(fvConfig([{ id: 'n', atMs: 20_000, deltaTicks: -30, headline: 'Some headline', visibility }]), unwrap(deriveStream('x', 'fair-value')));
  const account = unwrap(openAccount(createLedger(1 as TickValueMinor), 'm' as ActorId, 1_000, 0, 10_000 as PriceTicks)).accounts.m as Account;
  const order = (id: string, side: 'buy' | 'sell', priceTicks: number, at: number) =>
    acceptOrder(unwrap(validateOrderRequest(DEFAULT_INSTRUMENT_RULES, { kind: 'limit', id, actorId: 'm', side, quantity: 2, priceTicks })), unwrap(eventSeq(at)), unwrap(virtualTimeMs(at)));
  const book = [order('old', 'buy', 9_996, 10_000), order('new', 'sell', 9_974, 21_000)].reduce((b, o) => ({ ...b, [o.side === 'buy' ? 'bids' : 'asks']: unwrap(submitOrder(EMPTY_BOOK, o)).book[o.side === 'buy' ? 'bids' : 'asks'] }), EMPTY_BOOK);
  const see = (now: number, visibility: 'public' | 'private', lastTradeQuotedAt = 10_000) =>
    observeFor({ ...maker, id: 'm' }, { now, book, account, reservedCashMinor: 0, lastTradeTicks: 10_004, lastTradeQuotedAt, referenceTicks: 10_000, targetPosition: 0, fairValuePath: shock(visibility) });

  it('restates the reference and an older trade from the headline time on, never before', () => {
    expect(see(19_999, 'public')).toMatchObject({ referenceTicks: 10_000, lastTradeTicks: 10_004 });
    expect(see(20_000, 'public')).toMatchObject({ referenceTicks: 9_970, lastTradeTicks: 9_974 });
    expect(see(25_000, 'public', 21_000)).toMatchObject({ referenceTicks: 9_970, lastTradeTicks: 10_004 });
  });

  it('marks quotes placed before the headline as stale', () => {
    const obs = see(25_000, 'public');
    expect(obs.bids).toEqual([{ priceTicks: 9_996, quantity: 2, freshQuantity: 0 }]);
    expect(obs.asks).toEqual([{ priceTicks: 9_974, quantity: 2, freshQuantity: 2 }]);
    expect(obs.myOrders.map((o) => [o.id, o.fresh])).toEqual([['old', false], ['new', true]]);
  });

  it('shows no trace of private news', () => {
    expect(see(25_000, 'private')).toMatchObject({ referenceTicks: 10_000, lastTradeTicks: 10_004, signal: null, bids: [{ freshQuantity: 2 }] });
  });
});

describe('per-group parameter overrides (TASK-4.4)', () => {
  const S01 = scenarioS01 as ScenarioDefinition;
  it('replace only the named parameters of that group', () => {
    const specs = agentsFromScenario({ ...S01, agents: [{ type: 'noise_taker', count: 1 }, { type: 'uninformed_maker', count: 1, halfSpreadTicks: 8, maxOrderQuantity: 2 }] });
    const maker = specs.find((s) => s.type === 'uninformed_maker');
    const defaults = defaultParams('uninformed_maker', S01.eventModel.activityPerMinute, 1);
    expect(maker?.params).toEqual({ ...defaults, halfSpreadTicks: 8, maxOrderQuantity: 2 });
    expect(specs.find((s) => s.type === 'noise_taker')?.params).toEqual(defaultParams('noise_taker', S01.eventModel.activityPerMinute, 1));
  });

  it('are refused by the engine when out of range or on a trader that does not quote', () => {
    const api = createEngine();
    const bad = (group: object) => api.createRun({ ...S01, agents: [{ type: 'noise_taker', count: 1 }, group as never] }, 'overrides');
    expect(bad({ type: 'noise_taker', count: 1, halfSpreadTicks: 3 })).toMatchObject({ code: 'INVALID_SCENARIO' });
    expect(bad({ type: 'uninformed_maker', count: 1, halfSpreadTicks: 0 })).toMatchObject({ code: 'INVALID_SCENARIO' });
    expect(bad({ type: 'uninformed_maker', count: 1, maxOrderQuantity: 21 })).toMatchObject({ code: 'INVALID_SCENARIO' });
    expect(bad({ type: 'uninformed_maker', count: 1, halfSpreadTicks: 8 })).not.toHaveProperty('code');
  });
});

describe('volatility regimes (TASK-4.6.1)', () => {
  const S01 = scenarioS01 as ScenarioDefinition;
  it('switch the fair-value noise at the given times and leave scenarios without regimes unchanged', () => {
    const one = fairValueConfigFromScenario(S01);
    const same = fairValueConfigFromScenario({ ...S01, eventModel: { ...S01.eventModel, regimes: [{ fromMs: 0, volatilityTicks: S01.eventModel.volatilityTicks }] } });
    expect(same).toEqual(one);
    const two = fairValueConfigFromScenario({ ...S01, eventModel: { ...S01.eventModel, volatilityTicks: 1, regimes: [{ fromMs: 0, volatilityTicks: 1 }, { fromMs: 60_000, volatilityTicks: 20 }] } });
    if (!two.ok) throw new Error(two.problems.join());
    const path = generateFairValuePath(two.value, unwrap(deriveStream('regimes', 'fair-value')));
    const steps = path.filter((e): e is Extract<MarketEvent, { type: 'fair_value_update' }> => e.type === 'fair_value_update');
    const jumps = (from: number, to: number) => steps.filter((e) => e.at > from && e.at <= to).map((e, i, all) => Math.abs((e.fairValueTicks as number) - ((all[i - 1]?.fairValueTicks as number | undefined) ?? (e.fairValueTicks as number))));
    expect(Math.max(...jumps(1_000, 59_000))).toBeLessThanOrEqual(1 + 1);
    expect(Math.max(...jumps(61_000, 119_000))).toBeGreaterThan(5);
  });

  it('are refused by the engine unless the first starts at 0 with the scenario volatility and all fall inside the run', () => {
    const api = createEngine();
    const run = (regimes: unknown) => api.createRun({ ...S01, eventModel: { ...S01.eventModel, regimes } } as ScenarioDefinition, 'regimes');
    const v = S01.eventModel.volatilityTicks;
    expect(run([{ fromMs: 0, volatilityTicks: v }, { fromMs: 60_000, volatilityTicks: 9 }])).not.toHaveProperty('code');
    expect(run([{ fromMs: 0, volatilityTicks: v + 1 }])).toMatchObject({ code: 'INVALID_SCENARIO' });
    expect(run([{ fromMs: 1_000, volatilityTicks: v }])).toMatchObject({ code: 'INVALID_SCENARIO' });
    expect(run([{ fromMs: 0, volatilityTicks: v }, { fromMs: 120_000, volatilityTicks: 9 }])).toMatchObject({ code: 'INVALID_SCENARIO' });
    expect(run([{ fromMs: 0, volatilityTicks: v }, { fromMs: 60_000, volatilityTicks: 9 }, { fromMs: 30_000, volatilityTicks: 2 }])).toMatchObject({ code: 'INVALID_SCENARIO' });
    expect(run([])).toMatchObject({ code: 'INVALID_SCENARIO' });
  });
});
