/**
 * Malformed command sequences, numeric overflow and cancellation edge cases
 * at the engine boundary (TASK-1.9.4). Every case checks that a rejection
 * leaves book and ledger untouched, keeps the run healthy, and replays to the
 * same digests from the action log.
 */
import { describe, expect, it } from 'vitest';
import scenarioS01 from '../../../examples/scenario-S01.json';
import { LIMITS, type EngineApi, type OrderId, type PlayerAction, type PriceTicks, type Quantity, type RunState, type ScenarioDefinition, type Transition } from '../types';
import { createEngine, inspectRun, isRejection, replayRun, strictInvariantProbe } from './run';

const S01 = scenarioS01 as ScenarioDefinition;
const api = createEngine({ invariantProbe: strictInvariantProbe });

function must(t: Transition): RunState {
  if (t.rejection) throw new Error(t.rejection.code);
  return t.state;
}

function startAt(engine: EngineApi, scenario: ScenarioDefinition, seed: string, at: number): RunState {
  const created = engine.createRun(scenario, seed);
  if (isRejection(created)) throw new Error(created.code);
  return must(engine.advanceUntil(must(engine.start(created)), at));
}

function expectReplayMatches(engine: EngineApi, scenario: ScenarioDefinition, seed: string, state: RunState): void {
  const result = engine.finish(state);
  const replay = replayRun({ scenario, seed, engineVersion: engine.engineVersion, actionLog: result.actionLog, endedAtMs: result.endedAtMs, endTapeCursor: result.endTapeCursor });
  expect(isRejection(replay) ? replay.code : replay.finalResultDigest).toBe(result.finalResultDigest);
}

describe('malformed player commands', () => {
  const base = startAt(api, S01, 'malformed', 10_000);
  const garbage: [string, unknown, string][] = [
    ['null action', null, 'INVALID_ORDER_KIND'],
    ['empty object', {}, 'INVALID_ORDER_KIND'],
    ['unknown kind', { kind: 'teleport', orderId: 'a' }, 'INVALID_ORDER_KIND'],
    ['missing side', { kind: 'place_market', orderId: 'a', quantity: 1 }, 'INVALID_SIDE'],
    ['bad side', { kind: 'place_limit', orderId: 'a', side: 'up', priceTicks: 9_990, quantity: 1 }, 'INVALID_SIDE'],
    ['quantity as text', { kind: 'place_market', orderId: 'a', side: 'buy', quantity: '5' }, 'INVALID_QUANTITY'],
    ['NaN quantity', { kind: 'place_market', orderId: 'a', side: 'buy', quantity: Number.NaN }, 'INVALID_QUANTITY'],
    ['infinite quantity', { kind: 'place_market', orderId: 'a', side: 'buy', quantity: Number.POSITIVE_INFINITY }, 'INVALID_QUANTITY'],
    ['quantity above the limit', { kind: 'place_market', orderId: 'a', side: 'buy', quantity: LIMITS.maxQuantity + 1 }, 'INVALID_QUANTITY'],
    ['negative price', { kind: 'place_limit', orderId: 'a', side: 'buy', priceTicks: -5, quantity: 1 }, 'INVALID_PRICE'],
    ['price above the limit', { kind: 'place_limit', orderId: 'a', side: 'sell', priceTicks: LIMITS.maxPriceTicks + 1, quantity: 1 }, 'INVALID_PRICE'],
    ['empty order id', { kind: 'place_market', orderId: '', side: 'buy', quantity: 1 }, 'INVALID_ID'],
    ['order id of 65 characters', { kind: 'place_market', orderId: 'x'.repeat(65), side: 'buy', quantity: 1 }, 'INVALID_ID'],
    ['order id that is an object', { kind: 'cancel', orderId: { id: 'a' } }, 'INVALID_ID'],
  ];

  it.each(garbage)('%s is rejected without touching book or ledger', (_name, action, code) => {
    const t = api.submitAction(base, action as PlayerAction);
    expect(t.rejection?.code).toBe(code);
    expect(inspectRun(t.state).book).toBe(inspectRun(base).book);
    expect(inspectRun(t.state).ledger).toBe(inspectRun(base).ledger);
    expect(inspectRun(t.state).fault).toBeNull();
  });

  it.each([
    ['NaN events', (s: RunState) => api.advance(s, Number.NaN)],
    ['events as text', (s: RunState) => api.advance(s, '5' as unknown as number)],
    ['negative time', (s: RunState) => api.advanceUntil(s, -1)],
    ['infinite time', (s: RunState) => api.advanceUntil(s, Number.POSITIVE_INFINITY)],
    ['fractional time', (s: RunState) => api.advanceUntil(s, 12_000.5)],
  ])('advance with %s is INVALID_STEP and does not move time', (_name, call) => {
    const t = call(base);
    expect(t.rejection?.code).toBe('INVALID_STEP');
    expect(t.state).toBe(base);
  });

  it('a whole garbage sequence replays to the identical result', () => {
    let s = base;
    for (const [, action] of garbage) s = api.submitAction(s, action as PlayerAction).state;
    s = must(api.advanceUntil(s, 20_000));
    s = api.submitAction(s, { kind: 'place_limit', orderId: 'ok-1' as OrderId, side: 'buy', priceTicks: 9_000.5 as PriceTicks, quantity: 1 as Quantity }).state;
    expect(inspectRun(s).fault).toBeNull();
    expectReplayMatches(api, S01, 'malformed', s);
  });
});

describe('numeric overflow rejects before mutation', () => {
  it('a sale whose proceeds would push cash past the safe limit is NUMERIC_OVERFLOW', () => {
    const rich: ScenarioDefinition = { ...S01, id: 'S93', portfolio: { initialCashMinor: LIMITS.maxAbsCashMinor - 50, initialInventory: 0, maxAbsInventory: 25, shortAllowed: true } };
    const s = startAt(api, rich, 'overflow', 10_000);
    expect(api.getPlayerView(s).bids.length).toBeGreaterThan(0);
    const t = api.submitAction(s, { kind: 'place_market', orderId: 'sell-1' as OrderId, side: 'sell', quantity: 1 as Quantity });
    expect(t.rejection?.code).toBe('NUMERIC_OVERFLOW');
    expect(inspectRun(t.state).book).toBe(inspectRun(s).book);
    expect(inspectRun(t.state).ledger).toBe(inspectRun(s).ledger);
    expect(inspectRun(t.state).fault).toBeNull();
    expectReplayMatches(api, rich, 'overflow', t.state);
  });

  it('a limit buy whose reserved notional cannot be represented is NUMERIC_OVERFLOW', () => {
    const wide: ScenarioDefinition = { ...S01, id: 'S94', asset: { ...S01.asset, tickValueMinor: LIMITS.maxTickValueMinor }, portfolio: { ...S01.portfolio, maxAbsInventory: LIMITS.maxQuantity } };
    const s = startAt(api, wide, 'overflow-2', 5_000);
    const t = api.submitAction(s, { kind: 'place_limit', orderId: 'huge' as OrderId, side: 'buy', priceTicks: LIMITS.maxPriceTicks as PriceTicks, quantity: 999_000 as Quantity });
    expect(t.rejection?.code).toBe('NUMERIC_OVERFLOW');
    expect(inspectRun(t.state).book).toBe(inspectRun(s).book);
  });

  it('a scenario whose agent capital would overflow is rejected at setup', () => {
    const r = api.createRun({ ...S01, asset: { ...S01.asset, initialMidTicks: LIMITS.maxPriceTicks, tickValueMinor: LIMITS.maxTickValueMinor } }, 'seed');
    expect(isRejection(r) && r.code).toBe('INVALID_SCENARIO');
  });
});

describe('cancellations', () => {
  it('cancel after a partial fill keeps the fills and releases the rest of the reservation', () => {
    let s = startAt(api, S01, 'partial', 3_000);
    const ask = api.getPlayerView(s).asks[0]?.priceTicks ?? 10_010;
    s = must(api.submitAction(s, { kind: 'place_limit', orderId: 'rest' as OrderId, side: 'sell', priceTicks: (ask - 1) as PriceTicks, quantity: 10 as Quantity }));
    expect(api.getPlayerView(s).portfolio.reservedPosition).toBe(10);
    let t = 3_000;
    while (api.getPlayerView(s).myFills.length === 0 && t < 110_000) {
      t += 500;
      s = must(api.advanceUntil(s, t));
    }
    const view = api.getPlayerView(s);
    const filled = view.myFills.reduce((n, f) => n + f.quantity, 0);
    const resting = view.myOrders.find((o) => o.id === 'rest');
    expect(filled).toBeGreaterThan(0);
    expect(resting?.status).toBe('partially_filled');
    expect(view.portfolio.reservedPosition).toBe(10 - filled);

    s = must(api.submitAction(s, { kind: 'cancel', orderId: 'rest' as OrderId }));
    const after = api.getPlayerView(s);
    expect(after.myOrders).toEqual([]);
    expect(after.portfolio.reservedPosition).toBe(0);
    expect(after.portfolio.position).toBe(S01.portfolio.initialInventory - filled);
    expect(after.myFills).toHaveLength(view.myFills.length);

    const again = api.submitAction(s, { kind: 'cancel', orderId: 'rest' as OrderId });
    expect(again.rejection?.code).toBe('UNKNOWN_ORDER');
    const reuse = api.submitAction(s, { kind: 'place_limit', orderId: 'rest' as OrderId, side: 'buy', priceTicks: 9_000 as PriceTicks, quantity: 1 as Quantity });
    expect(reuse.rejection?.code).toBe('DUPLICATE_ORDER_ID');
    expectReplayMatches(api, S01, 'partial', reuse.state);
  });

  it('a fully filled market order cannot be canceled', () => {
    let s = startAt(api, S01, 'filled', 5_000);
    s = must(api.submitAction(s, { kind: 'place_market', orderId: 'm1' as OrderId, side: 'buy', quantity: 1 as Quantity }));
    expect(api.submitAction(s, { kind: 'cancel', orderId: 'm1' as OrderId }).rejection?.code).toBe('UNKNOWN_ORDER');
  });

  it('the session end cancels resting player orders with visible events and no liquidation trades', () => {
    let s = startAt(api, S01, 'session-end', 5_000);
    s = must(api.submitAction(s, { kind: 'place_limit', orderId: 'far' as OrderId, side: 'buy', priceTicks: 9_000 as PriceTicks, quantity: 15 as Quantity }));
    s = must(api.advanceUntil(s, 200_000));
    const view = api.getPlayerView(s);
    expect(view.status).toBe('finished');
    expect(view.myOrders).toEqual([]);
    expect(view.portfolio.reservedCashMinor).toBe(0);
    // Market orders from agents may sweep down to a far bid during the run, but nothing trades at the end.
    const bought = view.myFills.reduce((n, f) => n + f.quantity, 0);
    expect(bought).toBeLessThan(15);
    expect(view.myFills.every((f) => f.at < 120_000)).toBe(true);
    expect(view.portfolio.position).toBe(S01.portfolio.initialInventory + bought);
    const tail = view.recentEvents.slice(-2).map((e) => e.type);
    expect(tail).toEqual(['order_canceled', 'run_finished']);
  });

  it('a cancel while paused is refused and changes nothing', () => {
    let s = startAt(api, S01, 'paused-cancel', 5_000);
    s = must(api.submitAction(s, { kind: 'place_limit', orderId: 'p' as OrderId, side: 'buy', priceTicks: 9_000 as PriceTicks, quantity: 1 as Quantity }));
    const paused = must(api.pause(s));
    const t = api.submitAction(paused, { kind: 'cancel', orderId: 'p' as OrderId });
    expect(t.rejection?.code).toBe('RUN_NOT_RUNNING');
    expect(t.state).toBe(paused);
  });
});
