import { describe, expect, it } from 'vitest';
import { createEngine, isRejection, strictInvariantProbe } from '../core/sim';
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
