import { describe, expect, it } from 'vitest';
import { isRejection, replayRun } from '../core/sim';
import { findMode, GAME_MODES, type GameMode } from '../features/play/modes';
import { startRunFromId } from '../features/play/runSetup';
import { createGameAdapter, submitQuote } from './gameAdapter';
import { createSessionClock, PRACTICE_CLOCK, TIMED_CLOCK, type ClockPolicy, type Timer } from './sessionClock';

function fakeTimer() {
  let time = 0;
  let tick: (() => void) | null = null;
  const timer: Timer = {
    now: () => time,
    every: (_ms, fn) => {
      tick = fn;
      return () => (tick = null);
    },
  };
  return { timer, pass: (ms: number) => { time += ms; tick?.(); }, active: () => tick !== null };
}

function session(policy: ClockPolicy = PRACTICE_CLOCK, runId = 'classic-00010f10ffab') {
  const run = startRunFromId(runId);
  if ('error' in run) throw new Error(run.error);
  const adapter = createGameAdapter(run.api, run.state);
  const fake = fakeTimer();
  return { adapter, clock: createSessionClock(adapter, 120_000, policy, fake.timer), ...fake };
}
const quote = { bid: 9_998, ask: 10_002, size: 2 };

describe('session clock', () => {
  it('holds at time 0 until started, then follows the timer and finishes by itself', () => {
    const s = session();
    s.pass(5_000);
    expect(s.adapter.getView().now).toBe(0);
    expect(s.clock.start()).toBe(true);
    s.pass(200);
    expect(s.adapter.getView().now).toBe(200);
    for (let i = 0; i < 200; i += 1) s.pass(1_000);
    expect(s.clock.getState().phase).toBe('finished');
    expect(s.adapter.getView()).toMatchObject({ now: 120_000, status: 'finished' });
    expect(s.active()).toBe(false);
  });

  it('never moves virtual time or events while paused, however long', () => {
    const s = session();
    submitQuote(s.adapter, quote, 1);
    s.clock.start();
    for (let i = 0; i < 7; i += 1) s.pass(500);
    expect(s.clock.pause()).toBe(true);
    const before = s.adapter.getSnapshot();
    s.pass(3_600_000);
    expect(s.adapter.getSnapshot()).toBe(before);
    expect(submitQuote(s.adapter, quote, 2)).toMatchObject({ placed: false, rejection: { code: 'RUN_NOT_RUNNING' } });
    const { events } = s.adapter.getSnapshot();
    expect(s.clock.resume()).toBe(true);
    s.pass(200);
    expect(s.adapter.getView().now).toBe(3_700);
    expect(s.adapter.getSnapshot().events.slice(0, events.length)).toEqual(events);
  });

  it('gives the same result for the same actions, whatever the clock did in between', () => {
    const steady = session();
    submitQuote(steady.adapter, quote, 1);
    while (steady.clock.playRound());

    const messy = session();
    submitQuote(messy.adapter, quote, 1);
    messy.clock.start();
    for (let i = 0; i < 2_000 && messy.clock.getState().phase !== 'finished'; i += 1) {
      messy.pass(37 + (i % 11) * 60);
      if (i % 9 === 0 && messy.clock.pause()) {
        messy.pass(10_000);
        messy.clock.resume();
      }
      if (i % 31 === 0 && messy.clock.pause()) messy.clock.playRound();
      if (messy.clock.getState().phase === 'held') messy.clock.start();
    }
    expect(messy.adapter.getView().status).toBe('finished');
    expect(messy.adapter.finish()).toEqual(steady.adapter.finish());
    expect(messy.adapter.getSnapshot().events).toEqual(steady.adapter.getSnapshot().events);
  });

  it('plays exactly one round per step and reports its fills', () => {
    const s = session();
    submitQuote(s.adapter, quote, 1);
    expect(s.clock.rounds).toBe(12);
    s.clock.playRound();
    expect(s.adapter.getView().now).toBe(10_000);
    expect(s.clock.getState()).toEqual({ phase: 'held', report: { round: 1, fills: [], openOrders: 2 }, checkpoint: null });
    s.clock.playRound();
    expect(s.clock.getState().report).toMatchObject({ round: 2, fills: [{ id: 'fill-1', priceTicks: 9_998, quantity: 2 }], openOrders: 1 });
  });

  it('reports every fill exactly once even when one tick crosses several rounds', () => {
    const s = session({ ...TIMED_CLOCK });
    submitQuote(s.adapter, quote, 1);
    const seen = new Map<number, number>();
    s.clock.subscribe(() => {
      const r = s.clock.getState().report;
      if (r !== null) seen.set(r.round, r.fills.length);
    });
    s.clock.start();
    for (let i = 0; i < 13; i += 1) s.pass(10_000);
    expect([...seen.values()].reduce((a, b) => a + b, 0)).toBe(s.adapter.getView().myFills.length);
    expect(s.clock.getState().report?.round).toBe(12);
  });

  it('caps a jump after a sleeping tab in practice, but keeps real time when timed', () => {
    const practice = session();
    practice.clock.start();
    practice.pass(60_000);
    expect(practice.adapter.getView().now).toBe(1_000);
    const timed = session(TIMED_CLOCK);
    timed.clock.start();
    timed.pass(60_000);
    expect(timed.adapter.getView().now).toBe(60_000);
  });

  it('has no pause and no single rounds in the timed policy', () => {
    const s = session(TIMED_CLOCK);
    expect(s.clock.playRound()).toBe(false);
    s.clock.start();
    expect(s.clock.pause()).toBe(false);
    expect(s.clock.getState().phase).toBe('auto');
    expect(s.adapter.getView().status).toBe('running');
  });

  it('ignores commands that do not fit the phase, including everything after the end', () => {
    const s = session();
    expect(s.clock.pause()).toBe(false);
    expect(s.clock.resume()).toBe(false);
    s.clock.start();
    expect(s.clock.start()).toBe(false);
    expect(s.clock.playRound()).toBe(false);
    expect(s.clock.end()).toBe(true);
    const after = s.adapter.getSnapshot();
    expect([s.clock.start(), s.clock.pause(), s.clock.resume(), s.clock.playRound(), s.clock.end()]).toEqual([false, false, false, false, false]);
    expect(submitQuote(s.adapter, quote, 1).placed).toBe(false);
    expect(s.adapter.getSnapshot().events).toEqual(after.events);
    expect(s.active()).toBe(false);
  });

  it.each(GAME_MODES.map((m) => [m.id, m] as const))('%s: ending early gives a result that replays to the same digests', (id, mode) => {
    const run = startRunFromId(`${id}-00010f10ffab`);
    if ('error' in run) throw new Error(run.error);
    const adapter = createGameAdapter(run.api, run.state);
    submitQuote(adapter, quote, 1);
    adapter.advanceTo(33_333);
    const unended = adapter.finish();
    expect(adapter.end()).toBeNull();
    expect(adapter.getView()).toMatchObject({ status: 'finished', now: 33_333, myOrders: [] });
    const result = adapter.finish();
    expect(result).toEqual(unended);
    const replay = replayRun({ ...result, scenario: mode.scenario }, mode.engineOptions);
    if (isRejection(replay)) throw new Error(replay.code);
    expect(replay.finalResultDigest).toBe(result.finalResultDigest);
  });
});

describe('review checkpoints (TASK-4.4.3)', () => {
  const news = findMode('news') as GameMode;
  const guided = (policy: ClockPolicy = PRACTICE_CLOCK) => {
    const run = startRunFromId('news-checkpoint1');
    if ('error' in run) throw new Error(run.error);
    const adapter = createGameAdapter(run.api, run.state);
    const fake = fakeTimer();
    return { adapter, clock: createSessionClock(adapter, 120_000, policy, fake.timer, news.checkpoints), ...fake };
  };

  it('hold the running clock at each checkpoint once, with its text, until the player goes on', () => {
    const s = guided();
    s.clock.start();
    for (let i = 0; i < 100; i += 1) s.pass(1_000);
    expect(s.adapter.getView().now).toBe(40_000);
    expect(s.clock.getState()).toMatchObject({ phase: 'held', checkpoint: { atMs: 40_000, title: 'News just arrived' } });
    expect(s.active()).toBe(false);
    s.clock.start();
    expect(s.clock.getState().checkpoint).toBeNull();
    for (let i = 0; i < 100; i += 1) s.pass(1_000);
    expect(s.clock.getState().checkpoint?.atMs).toBe(50_000);
    s.clock.start();
    for (let i = 0; i < 100; i += 1) s.pass(1_000);
    expect(s.clock.getState().checkpoint?.atMs).toBe(80_000);
    s.clock.start();
    for (let i = 0; i < 100; i += 1) s.pass(1_000);
    expect(s.clock.getState()).toMatchObject({ phase: 'finished', checkpoint: null });
  });

  it('show a checkpoint when a single round ends on it', () => {
    const s = guided();
    for (let i = 0; i < 3; i += 1) s.clock.playRound();
    expect(s.clock.getState().checkpoint).toBeNull();
    s.clock.playRound();
    expect(s.clock.getState()).toMatchObject({ phase: 'held', checkpoint: { atMs: 40_000 } });
    s.clock.playRound();
    expect(s.clock.getState().checkpoint?.atMs).toBe(50_000);
  });

  it('are skipped by the timed clock, and never change the market: same actions, same digests', () => {
    const timed = guided(TIMED_CLOCK);
    timed.clock.start();
    for (let i = 0; i < 130; i += 1) timed.pass(1_000);
    expect(timed.clock.getState()).toMatchObject({ phase: 'finished', checkpoint: null });

    const play = (checkpoints: boolean) => {
      const run = startRunFromId('news-checkpoint2');
      if ('error' in run) throw new Error(run.error);
      const adapter = createGameAdapter(run.api, run.state);
      const fake = fakeTimer();
      const clock = createSessionClock(adapter, 120_000, PRACTICE_CLOCK, fake.timer, checkpoints ? news.checkpoints : []);
      for (let round = 1; round <= 12; round += 1) {
        submitQuote(adapter, quote, round);
        clock.playRound();
      }
      return adapter.finish();
    };
    const [withStops, without] = [play(true), play(false)];
    expect(withStops.finalEventDigest).toBe(without.finalEventDigest);
    expect(withStops.finalResultDigest).toBe(without.finalResultDigest);
  });
});
