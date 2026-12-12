import { describe, expect, it } from 'vitest';
import scenarioS01 from '../../../examples/scenario-S01.json';
import { checkBookInvariants } from '../orderbook/book';
import { reconcile } from '../portfolio/ledger';
import type { BasisPoints, DomainRejection, EngineApi, OrderId, PlayerAction, PriceTicks, Quantity, RunState, ScenarioDefinition, Transition } from '../types';
import { ANONYMOUS_COUNTERPARTY, createEngine, engine, inspectRun, isRejection, type InvariantSnapshot } from './run';

const S01 = scenarioS01 as ScenarioDefinition;
const MIXED: ScenarioDefinition = {
  ...S01,
  id: 'S90',
  eventModel: { type: 'mixed', activityPerMinute: 30, volatilityTicks: 6 },
  agents: [...S01.agents, { type: 'inventory_maker', count: 1 }, { type: 'informed_trader', count: 1 }],
};
const PRIVATE_SHOCK = [{ id: 'secret', atMs: 30_000, deltaTicks: 40, headline: 'Private upgrade', visibility: 'private' as const }];
const PUBLIC_SHOCK = [{ id: 'open', atMs: 60_000, deltaTicks: -20, headline: 'Public downgrade', visibility: 'public' as const }];

const strictProbe = (snap: InvariantSnapshot) => [...checkBookInvariants(snap.book), ...reconcile(snap.ledger)];

function created(api: EngineApi, scenario: ScenarioDefinition, seed: string): RunState {
  const r = api.createRun(scenario, seed);
  if (isRejection(r)) throw new Error(r.code);
  return r;
}

function ok(t: Transition): RunState {
  if (t.rejection !== null) throw new Error(`unexpected rejection ${t.rejection.code}`);
  return t.state;
}

const limit = (orderId: string, side: 'buy' | 'sell', priceTicks: number, quantity: number): PlayerAction => ({
  kind: 'place_limit',
  orderId: orderId as OrderId,
  side,
  priceTicks: priceTicks as PriceTicks,
  quantity: quantity as Quantity,
});
const market = (orderId: string, side: 'buy' | 'sell', quantity: number): PlayerAction => ({ kind: 'place_market', orderId: orderId as OrderId, side, quantity: quantity as Quantity });
const cancel = (orderId: string): PlayerAction => ({ kind: 'cancel', orderId: orderId as OrderId });

/** A fixed player script: (virtual time, action). Prices are relative to the live book. */
type Step = { readonly at: number; readonly make: (state: RunState, api: EngineApi) => PlayerAction };
const SCRIPT: readonly Step[] = [
  { at: 5_000, make: (s, api) => limit('p1', 'buy', (api.getPlayerView(s).bids[0]?.priceTicks ?? 9_990) - 1, 2) },
  { at: 12_000, make: () => market('p2', 'buy', 2) },
  { at: 20_000, make: (s, api) => limit('p3', 'sell', (api.getPlayerView(s).asks[0]?.priceTicks ?? 10_010) + 1, 3) },
  { at: 33_000, make: () => cancel('p1') },
  { at: 47_000, make: () => market('p4', 'sell', 1) },
];

type Stepper = (api: EngineApi, state: RunState, target: number) => RunState;
/** Advance to `target` in fixed virtual-time chunks, optionally pausing and resuming between chunks. */
const byChunks =
  (chunkMs: number, pauseEvery = 0): Stepper =>
  (api, state, target) => {
    let s = state;
    let i = 0;
    while (api.getPlayerView(s).now < target) {
      s = ok(api.advanceUntil(s, Math.min(target, api.getPlayerView(s).now + chunkMs)));
      i += 1;
      if (pauseEvery > 0 && i % pauseEvery === 0 && api.getPlayerView(s).status === 'running') s = ok(api.resume(ok(api.pause(s))));
    }
    return s;
  };
/** Advance one tape item at a time (each moves time by at most one fair-value step), then land exactly. */
const byItems: Stepper = (api, state, target) => {
  let s = state;
  while (api.getPlayerView(s).now < target - 2_000 && api.getPlayerView(s).status === 'running') s = ok(api.advance(s, 1));
  return ok(api.advanceUntil(s, target));
};

function runScript(api: EngineApi, scenario: ScenarioDefinition, seed: string, stepper: Stepper, script: readonly Step[] = SCRIPT) {
  let s = ok(api.start(created(api, scenario, seed)));
  const rejections: string[] = [];
  for (const step of script) {
    s = stepper(api, s, step.at);
    const t = api.submitAction(s, step.make(s, api));
    if (t.rejection) rejections.push(t.rejection.code);
    s = t.state;
  }
  s = stepper(api, s, scenario.durationVirtualSec * 1_000);
  return { state: s, result: api.finish(s), rejections };
}

describe('createRun', () => {
  it('returns a ready run for a valid scenario and seed', () => {
    const s = created(engine, S01, 'seed-1');
    expect(engine.getPlayerView(s).status).toBe('ready');
    expect(engine.getPlayerView(s).recentEvents).toEqual([]);
  });

  it.each([
    ['empty seed', S01, '', 'INVALID_SEED'],
    ['seed over 256 characters', S01, 'x'.repeat(257), 'INVALID_SEED'],
    ['zero duration', { ...S01, durationVirtualSec: 0 }, 'seed', 'INVALID_SCENARIO'],
    ['unknown agent type', { ...S01, agents: [{ type: 'whale', count: 1 }] }, 'seed', 'INVALID_SCENARIO'],
    ['bad id', { ...S01, id: 'scenario-1' }, 'seed', 'INVALID_SCENARIO'],
    ['fractional initial cash', { ...S01, portfolio: { ...S01.portfolio, initialCashMinor: 10.5 } }, 'seed', 'INVALID_SCENARIO'],
  ])('rejects %s', (_name, scenario, seed, code) => {
    const r = engine.createRun(scenario as ScenarioDefinition, seed);
    expect(isRejection(r) && r.code).toBe(code);
  });

  it('rejects invalid fees and shocks passed as engine options', () => {
    const badFees = createEngine({ fees: { makerBps: -1 as BasisPoints, takerBps: 0 as BasisPoints } }).createRun(S01, 'seed');
    expect(isRejection(badFees) && badFees.code).toBe('INVALID_SCENARIO');
    const badShock = createEngine({ shocks: [{ id: 'late', atMs: 999_999, deltaTicks: 1, headline: 'x', visibility: 'public' }] }).createRun(S01, 'seed');
    expect(isRejection(badShock) && badShock.code).toBe('INVALID_SCENARIO');
  });
});

describe('scripted lifecycle', () => {
  it('moves ready -> running <-> paused -> finished and refuses commands in the wrong phase', () => {
    const ready = created(engine, S01, 'lifecycle');
    const expectRejected = (t: Transition, code: DomainRejection['code'], same: RunState) => {
      expect(t.rejection?.code).toBe(code);
      expect(t.state).toBe(same);
      expect(t.events).toEqual([]);
    };
    expectRejected(engine.submitAction(ready, market('m', 'buy', 1)), 'RUN_NOT_RUNNING', ready);
    expectRejected(engine.advance(ready, 1), 'RUN_NOT_RUNNING', ready);
    expectRejected(engine.pause(ready), 'INVALID_PHASE', ready);
    expectRejected(engine.resume(ready), 'INVALID_PHASE', ready);

    const startT = engine.start(ready);
    const running = ok(startT);
    expect(startT.events.map((e) => e.type)).toEqual(['run_started']);
    expect(engine.getPlayerView(running).status).toBe('running');
    expectRejected(engine.start(running), 'INVALID_PHASE', running);
    expectRejected(engine.advance(running, 0), 'INVALID_STEP', running);
    expectRejected(engine.advance(running, 10_001), 'INVALID_STEP', running);
    expectRejected(engine.advance(running, 1.5), 'INVALID_STEP', running);

    const at10 = ok(engine.advanceUntil(running, 10_000));
    expect(engine.getPlayerView(at10).now).toBe(10_000);
    expectRejected(engine.advanceUntil(at10, 9_999), 'INVALID_STEP', at10);

    const paused = ok(engine.pause(at10));
    expect(engine.getPlayerView(paused).status).toBe('paused');
    expectRejected(engine.advance(paused, 5), 'RUN_NOT_RUNNING', paused);
    expectRejected(engine.advanceUntil(paused, 20_000), 'RUN_NOT_RUNNING', paused);
    expectRejected(engine.submitAction(paused, market('m', 'buy', 1)), 'RUN_NOT_RUNNING', paused);
    expect(engine.getPlayerView(paused).now).toBe(10_000);

    const resumed = ok(engine.resume(paused));
    const done = ok(engine.advanceUntil(resumed, 10_000_000));
    const view = engine.getPlayerView(done);
    expect(view.status).toBe('finished');
    expect(view.now).toBe(120_000);
    expect(view.recentEvents.at(-1)?.type).toBe('run_finished');
    expect(inspectRun(done).cursor).toBe(inspectRun(done).tapeLength);
    expectRejected(engine.advance(done, 1), 'RUN_NOT_RUNNING', done);
    expectRejected(engine.submitAction(done, market('m', 'buy', 1)), 'RUN_NOT_RUNNING', done);
    expectRejected(engine.resume(done), 'INVALID_PHASE', done);
  });

  it('advance(n) processes exactly n tape items and stops at the session end', () => {
    const s = ok(engine.start(created(engine, S01, 'count')));
    expect(inspectRun(ok(engine.advance(s, 7))).cursor).toBe(7);
    const end = ok(engine.advance(s, 10_000));
    expect(engine.getPlayerView(end).status).toBe('finished');
    expect(inspectRun(end).cursor).toBe(inspectRun(end).tapeLength);
  });

  it('runs the player script with real fills, reservations and cancels', () => {
    const api = createEngine({ invariantProbe: strictProbe });
    let s = byChunks(1_000)(api, ok(api.start(created(api, S01, 'script'))), 5_000);
    const before = api.getPlayerView(s);
    const bid = (before.bids[0]?.priceTicks ?? 9_990) - 1;
    s = ok(api.submitAction(s, limit('p1', 'buy', bid, 2)));
    let view = api.getPlayerView(s);
    expect(view.myOrders.map((o) => o.id)).toEqual(['p1']);
    expect(view.portfolio.reservedCashMinor).toBe(2 * bid);

    s = ok(api.submitAction(s, cancel('p1')));
    view = api.getPlayerView(s);
    expect(view.myOrders).toEqual([]);
    expect(view.portfolio.reservedCashMinor).toBe(0);

    const ask = view.asks[0];
    expect(ask).toBeDefined();
    const t = api.submitAction(s, market('p2', 'buy', 1));
    s = ok(t);
    view = api.getPlayerView(s);
    expect(view.portfolio.position).toBe(S01.portfolio.initialInventory + 1);
    expect(view.portfolio.cashMinor).toBe(S01.portfolio.initialCashMinor - (ask?.priceTicks ?? 0));
    expect(view.lastTradeTicks).toBe(ask?.priceTicks);
    expect(t.events.map((e) => e.type)).toEqual(['order_accepted', 'fill']);
    const fill = view.myFills[0];
    expect(fill?.takerActorId).toBe('player');
    expect(fill?.makerActorId).toBe(ANONYMOUS_COUNTERPARTY);
    expect(fill?.makerOrderId).toBe(ANONYMOUS_COUNTERPARTY);
  });
});

describe('player rejections never mutate the book or the ledger', () => {
  const api = createEngine({ invariantProbe: strictProbe });
  const base = byChunks(1_000)(api, ok(api.start(created(api, S01, 'rejections'))), 8_000);
  const live = ok(api.submitAction(base, limit('mine', 'sell', 10_500, 1)));

  it.each([
    ['position limit', limit('a', 'buy', 9_000, 16), 'POSITION_LIMIT'],
    ['more than free inventory', market('b', 'sell', 10), 'INSUFFICIENT_INVENTORY'],
    ['duplicate id', limit('mine', 'buy', 9_000, 1), 'DUPLICATE_ORDER_ID'],
    ['zero quantity', limit('c', 'buy', 9_000, 0), 'INVALID_QUANTITY'],
    ['fractional price', limit('d', 'buy', 9_000.5, 1), 'OFF_TICK_PRICE'],
    ['malformed id', limit('bad id!', 'buy', 9_000, 1), 'INVALID_ID'],
    ['unknown order', cancel('nope'), 'UNKNOWN_ORDER'],
  ])('%s', (_name, action, code) => {
    const t = api.submitAction(live, action);
    expect(t.rejection?.code).toBe(code);
    const before = inspectRun(live);
    const after = inspectRun(t.state);
    expect(after.book).toBe(before.book);
    expect(after.ledger).toBe(before.ledger);
    expect(t.events.map((e) => e.type)).toEqual(['order_rejected']);
    expect(t.events[0]?.visibility).toEqual({ scope: 'actor', actorId: 'player' });
  });

  it("answers UNKNOWN_ORDER, not NOT_ORDER_OWNER, for another actor's order id", () => {
    const agentOrder = inspectRun(live).book.bids[0]?.orders[0];
    expect(agentOrder?.actorId).not.toBe('player');
    expect(api.submitAction(live, cancel(agentOrder?.id ?? 'x')).rejection?.code).toBe('UNKNOWN_ORDER');
  });

  it('logs rejected actions too, so a replay reproduces their events', () => {
    const t = api.submitAction(live, limit('a', 'buy', 9_000, 16));
    const result = api.finish(t.state);
    expect(result.actionLog.map((a) => [a.seq, a.kind, a.payload.orderId])).toEqual([
      [0, 'place_limit', 'mine'],
      [1, 'place_limit', 'a'],
    ]);
    expect(result.actionLog[1]?.virtualTimestamp).toBe(8_000);
  });
});

describe('determinism and UI-rate independence', () => {
  const api = createEngine({ shocks: PRIVATE_SHOCK, invariantProbe: strictProbe });

  it('same seed and actions give identical digests; another seed differs', () => {
    const a = runScript(api, MIXED, 'det-seed', byChunks(1_000));
    const b = runScript(api, MIXED, 'det-seed', byChunks(1_000));
    expect(b.result).toEqual(a.result);
    expect(a.result.finalEventDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(a.result.fillCount).toBeGreaterThan(0);
    expect(runScript(api, MIXED, 'other-seed', byChunks(1_000)).result.finalEventDigest).not.toBe(a.result.finalEventDigest);
  });

  it('pausing and the advance cadence do not alter outcomes', () => {
    const reference = runScript(api, MIXED, 'cadence', byChunks(1_000));
    for (const stepper of [byChunks(16), byChunks(250, 3), byChunks(7_000, 1), byItems]) {
      const r = runScript(api, MIXED, 'cadence', stepper);
      expect(r.result.finalEventDigest).toBe(reference.result.finalEventDigest);
      expect(r.result.finalResultDigest).toBe(reference.result.finalResultDigest);
      expect(r.rejections).toEqual(reference.rejections);
    }
  });

  it('player actions never change the exogenous tape', () => {
    const fairValues = (state: RunState) => inspectRun(state).events.flatMap((e) => (e.type === 'fair_value_update' || e.type === 'news' ? [`${e.at}:${e.type === 'news' ? e.headline : e.fairValueTicks}`] : []));
    const withPlayer = runScript(api, MIXED, 'tape', byChunks(1_000));
    const passive = runScript(api, MIXED, 'tape', byChunks(1_000), []);
    expect(fairValues(withPlayer.state)).toEqual(fairValues(passive.state));
    expect(fairValues(passive.state).length).toBeGreaterThan(120);
    expect(passive.result.fillCount).toBe(0);
    expect(passive.result.valuation.pnlMinor).toBe(S01.portfolio.initialInventory * (passive.result.valuation.markTicks - S01.asset.initialMidTicks));
  });

  it('keeps the ledger reconciled and inventory conserved over full runs', () => {
    for (const seed of ['inv-1', 'inv-2', 'inv-3']) {
      const { state } = runScript(api, MIXED, seed, byChunks(3_000));
      const { ledger, book } = inspectRun(state);
      expect(reconcile(ledger)).toEqual([]);
      expect(checkBookInvariants(book)).toEqual([]);
      const totalPosition = Object.values(ledger.accounts).reduce((sum, a) => sum + a.portfolio.position, 0);
      expect(totalPosition).toBe(S01.portfolio.initialInventory + MIXED.agents.reduce((n, g) => n + g.count, 0) * 1_000);
    }
  });
});

describe('information boundary', () => {
  const api = createEngine({ shocks: [...PRIVATE_SHOCK, ...PUBLIC_SHOCK] });
  const { state } = runScript(api, MIXED, 'boundary', byChunks(500));

  it('the player view holds no fair value, private news, agent identity or hidden sequence gaps', () => {
    const view = api.getPlayerView(state);
    const text = JSON.stringify(view);
    expect(text).not.toContain('fair_value_update');
    expect(text).not.toContain('Private upgrade');
    expect(text).not.toMatch(/noise-taker|uninformed-maker|inventory-maker|informed-trader/);
    expect(text).toContain('Public downgrade');
    const events = view.recentEvents;
    events.forEach((e, i) => {
      if (i > 0) expect(e.seq).toBe((events[i - 1]?.seq ?? 0) + 1);
    });
    expect(view.lastSeq).toBe(events.at(-1)?.seq);
    view.myFills.forEach((f, i) => expect(f.id).toBe(`fill-${i + 1}`));
  });

  it('the engine-only log does contain the private data that was hidden', () => {
    const text = JSON.stringify(inspectRun(state).events);
    expect(text).toContain('fair_value_update');
    expect(text).toContain('Private upgrade');
    expect(text).toContain('informed-trader-1');
  });

  it('transition events, collected step by step, equal the player view projection', () => {
    const started = api.start(created(api, MIXED, 'collect'));
    let s = ok(started);
    const collected = [...started.events];
    for (let t = 700; t <= 121_000; t += 700) {
      const view = api.getPlayerView(s);
      if (t % 7_000 === 0) {
        const tr = api.submitAction(s, { kind: 'place_market', orderId: `c${t}` as OrderId, side: t % 14_000 === 0 ? 'buy' : 'sell', quantity: 1 as Quantity });
        collected.push(...tr.events);
        s = tr.state;
      }
      if (view.status !== 'running') break;
      const tr = api.advanceUntil(s, t);
      collected.push(...tr.events);
      s = tr.state;
    }
    const view = api.getPlayerView(s);
    expect(collected.length).toBeGreaterThan(20);
    expect(collected.slice(-50)).toEqual(view.recentEvents);
    expect(collected.flatMap((e) => (e.type === 'fill' ? [e.fill] : []))).toEqual(view.myFills);
    expect(view.myFills.length).toBeGreaterThan(0);
  });

  it('transition events never include private events', () => {
    let s = ok(api.start(created(api, MIXED, 'boundary')));
    for (let t = 1_000; t <= 120_000; t += 1_000) {
      const tr = api.advanceUntil(s, t);
      for (const e of tr.events) expect(e.visibility.scope === 'public' || (e.visibility.scope === 'actor' && e.visibility.actorId === 'player')).toBe(true);
      s = tr.state;
    }
  });
});

describe('finish and the error phase', () => {
  it('an early finish ends the session at the current time without mutating the state', () => {
    const s = byChunks(1_000)(engine, ok(engine.start(created(engine, S01, 'early'))), 30_000);
    const r1 = engine.finish(s);
    expect(r1.endedAtMs).toBe(30_000);
    expect(engine.finish(s)).toEqual(r1);
    expect(engine.getPlayerView(s).status).toBe('running');
    expect(r1.finalPortfolio.reservedCashMinor).toBe(0);
  });

  it('finishing a run that never started values the opening portfolio at the initial mid', () => {
    const r = engine.finish(created(engine, S01, 'never'));
    expect(r.fillCount).toBe(0);
    expect(r.valuation.markTicks).toBe(S01.asset.initialMidTicks);
    expect(r.valuation.pnlMinor).toBe(0);
  });

  it('charges explicit fees on player fills', () => {
    const api = createEngine({ fees: { makerBps: 10 as BasisPoints, takerBps: 25 as BasisPoints } });
    let s = byChunks(1_000)(api, ok(api.start(created(api, S01, 'fees'))), 10_000);
    const ask = api.getPlayerView(s).asks[0]?.priceTicks ?? 0;
    s = ok(api.submitAction(s, market('f1', 'buy', 1)));
    const fee = Math.ceil((ask * 25) / 10_000);
    expect(api.getPlayerView(s).portfolio.cashMinor).toBe(S01.portfolio.initialCashMinor - ask - fee);
    expect(api.finish(s).totalFeesMinor).toBe(fee);
  });

  it('a failed invariant moves the run to error and keeps the last consistent state', () => {
    const api = createEngine({ invariantProbe: (snap) => (snap.now >= 30_000 ? ['simulated corruption'] : []) });
    const s = ok(api.advanceUntil(ok(api.start(created(api, S01, 'fault'))), 20_000));
    const t = api.advanceUntil(s, 40_000);
    expect(t.rejection).toBeNull();
    expect(api.getPlayerView(t.state).status).toBe('error');
    expect(inspectRun(t.state).fault).toBe('simulated corruption');
    expect(inspectRun(t.state).book).toBe(inspectRun(s).book);
    expect(api.getPlayerView(t.state).now).toBe(20_000);
    expect(api.advance(t.state, 1).rejection?.code).toBe('RUN_NOT_RUNNING');
    expect(api.submitAction(t.state, market('x', 'buy', 1)).rejection?.code).toBe('RUN_NOT_RUNNING');
    expect(() => api.finish(t.state)).toThrow(/error state/);
  });
});
