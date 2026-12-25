// @vitest-environment jsdom
/**
 * Performance baseline (TASK-8.5). A synthetic 10k sample: Classic stretched
 * to 30 minutes at 480 arrivals a minute, with the player re-quoting every
 * 10 seconds. That is about 15 times a normal session. Wall-clock time depends
 * on how busy the machine is (the whole suite runs on every core), so the
 * simulation check compares the run with itself: late rounds must cost about
 * what early rounds cost, which an accidental quadratic step breaks. Derived
 * data budgets are many times the local baseline (docs/PERFORMANCE.md).
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createGameAdapter, submitQuote } from '../app/gameAdapter';
import { createEngine, isRejection } from '../core/sim';
import { digestOf } from '../core/sim/digest';
import { timeline } from '../features/account/timeline';
import { TradeLog } from '../features/account/TradeLog';
import { metricsOfRun } from '../features/analytics/fromRun';
import { findMode } from '../features/play/modes';

const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');
const scenario = { ...mode.scenario, durationVirtualSec: 1800, eventModel: { ...mode.scenario.eventModel, activityPerMinute: 480 } };

function longRun() {
  const api = createEngine(mode!.engineOptions);
  const created = api.createRun(scenario, 'perf00000001');
  if (isRejection(created)) throw new Error(created.code);
  const started = api.start(created);
  if (started.rejection !== null) throw new Error(started.rejection.code);
  const adapter = createGameAdapter(api, started.state);
  const t0 = performance.now();
  const rounds: number[] = [];
  for (let t = 10_000, n = 1; t <= 1_800_000; t += 10_000, n += 1) {
    const r0 = performance.now();
    const mid = adapter.getView().markTicks;
    adapter.dispatch({ kind: 'cancel_all' } as never);
    submitQuote(adapter, { bid: mid - 2, ask: mid + 2, size: 1 }, n);
    adapter.advanceTo(t);
    rounds.push(performance.now() - r0);
  }
  return { adapter, totalMs: performance.now() - t0, rounds };
}

const time = <T,>(f: () => T): [T, number] => {
  const t0 = performance.now();
  const v = f();
  return [v, performance.now() - t0];
};

describe('performance budgets on a 10k sample (TASK-8.5.1, 8.5.4)', () => {
  const run = longRun();
  const snapshot = run.adapter.getSnapshot();
  const size = snapshot.events.length + snapshot.samples.length;

  it('the sample really is large: over 10,000 events and market samples', () => {
    expect(size).toBeGreaterThan(10_000);
    expect(snapshot.events.length).toBeGreaterThan(300);
  });

  it('simulates 30 market minutes in steady time: late rounds cost about what early rounds cost, and no round stalls', () => {
    const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;
    // The fastest round of each window: other work on a busy machine only ever adds time, so the minimum is the
    // steadiest estimate of a round's own cost (medians failed with the whole suite running on every core).
    const fastest = (xs: readonly number[]) => Math.min(...xs);
    const early = fastest(run.rounds.slice(10, 40));
    const late = fastest(run.rounds.slice(-30));
    expect(run.rounds).toHaveLength(180);
    // Before the shared logs (sharedLog.ts) late rounds cost 7.5 times early ones; now about 2.5 times (the book and the player's fills grow).
    expect(late).toBeLessThan(Math.max(5 * early, 10));
    expect(Math.max(...run.rounds)).toBeLessThan(Math.max(40 * median(run.rounds), 2_000));
  });

  it('builds the snapshot, the event log items and the measures within budget', () => {
    const [, snapMs] = time(() => run.adapter.getSnapshot());
    const [items, logMs] = time(() => timeline(snapshot.events, snapshot.samples, scenario));
    expect(items.length).toBeGreaterThan(1_000);
    const [result, finishMs] = time(() => run.adapter.finish());
    const final = run.adapter.getSnapshot();
    const [, metricsMs] = time(() => metricsOfRun(final.events, final.samples, result, scenario));
    expect(finishMs).toBeLessThan(30_000);
    expect(snapMs).toBeLessThan(1_000);
    expect(logMs).toBeLessThan(30_000);
    expect(metricsMs).toBeLessThan(30_000);
  });

  it('renders the event log as a bounded window, however long the run', () => {
    const [, renderMs] = time(() => render(<TradeLog events={snapshot.events} samples={snapshot.samples} scenario={scenario} />));
    const list = screen.getByRole('list', { name: 'Events, newest first' });
    expect(list.children.length).toBe(20);
    expect(renderMs).toBeLessThan(30_000);
  });
});

describe('display speed never changes the result (TASK-8.5 acceptance)', () => {
  // The clock speed only changes how often the page asks the engine to advance; these
  // step sizes stand for slow, normal and fast play, and for one jump to the end.
  const play = (stepMs: number) => {
    const m = findMode('news')!;
    const api = createEngine(m.engineOptions);
    const created = api.createRun(m.scenario, 'speed0000001');
    if (isRejection(created)) throw new Error(created.code);
    const started = api.start(created);
    if (started.rejection !== null) throw new Error(started.rejection.code);
    const adapter = createGameAdapter(api, started.state);
    const end = m.scenario.durationVirtualSec * 1_000;
    let quoted = false;
    for (let t = stepMs; ; t = Math.min(end, t + stepMs)) {
      // The same player action at the same market time, whatever the step size.
      if (!quoted && t >= 20_000) {
        adapter.advanceTo(20_000);
        const mid = adapter.getView().markTicks;
        submitQuote(adapter, { bid: mid - 3, ask: mid + 3, size: 2 }, 1);
        quoted = true;
      }
      adapter.advanceTo(t);
      if (t === end) break;
    }
    const result = adapter.finish();
    return { events: digestOf(adapter.getSnapshot().events), result: digestOf(result) };
  };

  it('gives the same events and result at 200 ms, 1 s and 10 s steps and in one jump', () => {
    const base = play(10_000);
    for (const step of [200, 1_000, 120_000]) expect(play(step)).toEqual(base);
  });
});
