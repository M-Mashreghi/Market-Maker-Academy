import { describe, expect, it } from 'vitest';
import { createEngine, isRejection, replayRun, strictInvariantProbe } from '../core/sim';
import type { OrderId, PriceTicks, Quantity, ScenarioDefinition } from '../core/types';
import scenarioS01 from '../../examples/scenario-S01.json';
import { createGameAdapter, submitQuote } from './gameAdapter';

const S01 = scenarioS01 as ScenarioDefinition;

function adapterAt(scenario: ScenarioDefinition = S01) {
  const api = createEngine({ invariantProbe: strictInvariantProbe });
  const created = api.createRun(scenario, 'adapter');
  if (isRejection(created)) throw new Error(created.code);
  return createGameAdapter(api, api.start(created).state);
}

describe('game adapter', () => {
  it('keeps the same view object until a command changes the run, and notifies subscribers', () => {
    const adapter = adapterAt();
    const first = adapter.getView();
    expect(adapter.getView()).toBe(first);
    const seen: number[] = [];
    const unsubscribe = adapter.subscribe((v) => seen.push(v.myOrders.length));
    expect(adapter.dispatch({ kind: 'place_limit', orderId: 'b1' as OrderId, side: 'buy', priceTicks: 9_990 as PriceTicks, quantity: 1 as Quantity })).toBeNull();
    expect(adapter.getView()).not.toBe(first);
    unsubscribe();
    adapter.dispatch({ kind: 'cancel', orderId: 'b1' as OrderId });
    expect(seen).toEqual([1]);
  });

  it('submits a quote as two limit orders with exactly the given prices and size', () => {
    const adapter = adapterAt();
    expect(submitQuote(adapter, { bid: 9_997, ask: 10_004, size: 3 }, 1)).toEqual({ placed: true, bidId: 'q1-bid', askId: 'q1-ask' });
    const orders = adapter.getView().myOrders.map((o) => ({ id: o.id, side: o.side, kind: o.kind, price: o.kind === 'limit' ? o.priceTicks : null, quantity: o.quantity }));
    expect(orders).toEqual([
      { id: 'q1-bid', side: 'buy', kind: 'limit', price: 9_997, quantity: 3 },
      { id: 'q1-ask', side: 'sell', kind: 'limit', price: 10_004, quantity: 3 },
    ]);
    expect(adapter.getView().portfolio.reservedCashMinor).toBe(9_997 * 3);
    expect(adapter.getView().portfolio.reservedPosition).toBe(3);
  });

  it('reports a rejected bid and places nothing', () => {
    const adapter = adapterAt();
    const outcome = submitQuote(adapter, { bid: 9_997, ask: 10_004, size: 26 }, 1);
    expect(outcome).toMatchObject({ placed: false, side: 'bid', bidCanceled: false, rejection: { code: 'POSITION_LIMIT' } });
    expect(adapter.getView().myOrders).toEqual([]);
  });

  it('cancels the bid when the ask is rejected, leaving nothing half-placed', () => {
    const adapter = adapterAt();
    const outcome = submitQuote(adapter, { bid: 9_997, ask: 10_004, size: 11 }, 2);
    expect(outcome).toMatchObject({ placed: false, side: 'ask', bidCanceled: true, rejection: { code: 'INSUFFICIENT_INVENTORY' } });
    expect(adapter.getView().myOrders).toEqual([]);
    expect(adapter.getView().portfolio.reservedCashMinor).toBe(0);
  });
});

describe('advancing the clock', () => {
  it('samples every engine step but notifies once, and ends exactly where the engine does', () => {
    const api = createEngine({});
    const created = api.createRun(S01, 'adapter');
    if (isRejection(created)) throw new Error(created.code);
    const started = api.start(created).state;
    const adapter = createGameAdapter(api, started);
    let notified = 0;
    adapter.subscribe(() => (notified += 1));
    expect(adapter.advanceTo(60_000)).toBeNull();
    expect(notified).toBe(1);
    expect(adapter.getSnapshot().samples.length).toBeGreaterThan(50);
    expect(adapter.getView()).toEqual(api.getPlayerView(api.advanceUntil(started, 60_000).state));
    const times = adapter.getSnapshot().samples.map((x) => x.at);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[times.length - 1]).toBe(60_000);
  });

  it('keeps every player-visible event, in order and without gaps, however the clock is cut up', () => {
    const run = (cuts: number[]) => {
      const adapter = adapterAt();
      submitQuote(adapter, { bid: 9_998, ask: 10_002, size: 2 }, 1);
      for (const t of cuts) adapter.advanceTo(t);
      return adapter.getSnapshot();
    };
    const whole = run([120_000]);
    const pieces = run(Array.from({ length: 24 }, (_, i) => (i + 1) * 5_000));
    expect(pieces.events).toEqual(whole.events);
    expect(whole.events.map((e) => e.seq)).toEqual(whole.events.map((_, i) => i));
    expect(whole.view.status).toBe('finished');
    expect(whole.events.some((e) => e.type === 'fill')).toBe(true);
  });

  it('refuses to advance a finished run and leaves the snapshot alone', () => {
    const adapter = adapterAt();
    adapter.advanceTo(120_000);
    const before = adapter.getSnapshot();
    expect(adapter.advanceTo(130_000)).not.toBeNull();
    expect(adapter.getSnapshot()).toBe(before);
  });
});

describe('delayed commands (TASK-4.5.2)', () => {
  const delayed = (latencyMs: number, seed = 'latency') => {
    const api = createEngine({ invariantProbe: strictInvariantProbe });
    const created = api.createRun(S01, seed);
    if (isRejection(created)) throw new Error(created.code);
    return createGameAdapter(api, api.start(created).state, { latencyMs });
  };
  const buy = (id: string, price = 9_990) => ({ kind: 'place_limit' as const, orderId: id as OrderId, side: 'buy' as const, priceTicks: price as PriceTicks, quantity: 1 as Quantity });

  it('queues a command and delivers it exactly at the time sent plus the delay, never earlier', () => {
    const adapter = delayed(1_500);
    adapter.advanceTo(1_000);
    expect(adapter.dispatch(buy('b1'))).toBeNull();
    expect(adapter.getView().myOrders).toEqual([]);
    expect(adapter.getSnapshot().pending).toEqual([{ number: 1, action: buy('b1'), sentAt: 1_000, dueAt: 2_500 }]);
    adapter.advanceTo(2_499);
    expect(adapter.getView().myOrders).toEqual([]);
    adapter.advanceTo(2_500);
    expect(adapter.getView().myOrders.map((o) => o.id)).toEqual(['b1']);
    const accepted = adapter.getSnapshot().events.find((e) => e.type === 'order_accepted');
    expect(accepted?.at).toBe(2_500);
    expect(adapter.getSnapshot().pending).toEqual([]);
    expect(adapter.getSnapshot().delivered).toEqual([{ number: 1, action: buy('b1'), sentAt: 1_000, dueAt: 2_500, rejection: null }]);
  });

  it('delivers several commands in the order sent within one advance, and a cancel arrives after its order', () => {
    const adapter = delayed(2_000);
    adapter.advanceTo(1_000);
    adapter.dispatch(buy('b1'));
    adapter.advanceTo(1_500);
    adapter.dispatch(buy('b2', 9_989));
    adapter.dispatch({ kind: 'cancel', orderId: 'b1' as OrderId });
    adapter.advanceTo(10_000);
    const mine = adapter.getSnapshot().events.filter((e) => (e.type === 'order_accepted' && e.order.actorId === 'player') || e.type === 'order_canceled');
    expect(mine.map((e) => [e.type, e.at])).toEqual([['order_accepted', 3_000], ['order_accepted', 3_500], ['order_canceled', 3_500]]);
    expect(adapter.getSnapshot().delivered.map((d) => d.number)).toEqual([1, 2, 3]);
  });

  it('reports a delayed rejection when the command arrives, not when it is sent', () => {
    const adapter = delayed(1_000);
    adapter.advanceTo(1_000);
    expect(adapter.dispatch({ kind: 'cancel', orderId: 'nothing' as OrderId })).toBeNull();
    adapter.advanceTo(2_000);
    expect(adapter.getSnapshot().delivered[0]?.rejection?.code).toBe('UNKNOWN_ORDER');
  });

  it('drops commands that would arrive after the session ends', () => {
    const adapter = delayed(5_000);
    adapter.advanceTo(117_000);
    adapter.dispatch(buy('late'));
    adapter.advanceTo(120_000);
    expect(adapter.getView().status).toBe('finished');
    expect(adapter.getSnapshot().pending).toEqual([]);
    expect(adapter.getSnapshot().dropped.map((d) => d.number)).toEqual([1]);
  });

  it('is deterministic, and the engine replay of the delivered actions reproduces the run', () => {
    const play = () => {
      const adapter = delayed(1_500, 'latency-replay');
      for (let at = 1_000; at < 120_000; at += 7_000) {
        adapter.advanceTo(at);
        for (const o of adapter.getView().myOrders) adapter.dispatch({ kind: 'cancel', orderId: o.id });
        adapter.dispatch(buy(`b${at}`, (adapter.getView().markTicks as number) - 2));
      }
      adapter.advanceTo(120_000);
      return adapter.finish();
    };
    const a = play();
    const b = play();
    expect(a.finalEventDigest).toBe(b.finalEventDigest);
    expect(a.finalResultDigest).toBe(b.finalResultDigest);
    const replay = replayRun({ ...a, scenario: S01 });
    if (isRejection(replay)) throw new Error(replay.code);
    expect(replay.finalEventDigest).toBe(a.finalEventDigest);
    // The engine records each command at the time it reached the market: sent at 1 s + 7 s * k, plus 1.5 s.
    expect(a.actionLog.every((x) => (x.virtualTimestamp - 2_500) % 7_000 === 0)).toBe(true);
  });

  it('refuses a delay that is not a whole number of milliseconds from 0 to 60000', () => {
    expect(() => delayed(-1)).toThrow();
    expect(() => delayed(1.5)).toThrow();
    expect(() => delayed(60_001)).toThrow();
  });
});
