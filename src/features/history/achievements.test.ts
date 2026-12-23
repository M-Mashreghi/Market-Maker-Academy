import { describe, expect, it } from 'vitest';
import { playPolicy } from '../../app/referencePolicies';
import { memoryBackend } from '../../storage/backend';
import { dailyChallenge } from '../daily/daily';
import { findMode, GAME_MODES } from '../play/modes';
import { historySummaryOf } from '../runs/savedRuns';
import { achievements, dailyStreak, isComplete, personalBests } from './achievements';
import { createHistoryStore, type RunSummary } from './historyStore';

const classic = findMode('classic');
if (classic === undefined) throw new Error('classic');
const full = (patch: Partial<RunSummary> = {}): RunSummary => {
  const mode = findMode(patch.modeId ?? 'classic') ?? classic;
  return {
    runId: `${mode.id}-seed0000001`, modeId: mode.id, scenarioId: mode.scenario.id, scenarioVersion: mode.scenario.version, engineVersion: '0.3.0', seed: 'seed0000001',
    pnlMinor: 0, fillCount: 0, feesMinor: 0, endedAtMs: mode.scenario.durationVirtualSec * 1_000, maxAbsChange: 0, rejections: 0,
    finishedDay: '2026-12-20', dailyDay: null, finalResultDigest: 'a'.repeat(64), ...patch,
  };
};
const daily = (day: string, patch: Partial<RunSummary> = {}): RunSummary => {
  const c = dailyChallenge(day);
  if (!c.ok) throw new Error(c.message);
  return full({ modeId: c.challenge.mode.id, runId: c.challenge.runId, seed: c.challenge.seed, dailyDay: day, finishedDay: day, ...patch });
};
/** History is stored newest first. */
const newestFirst = (...runs: RunSummary[]) => [...runs].reverse();
const earned = (h: readonly RunSummary[]) => Object.fromEntries(achievements(h, GAME_MODES.length).map((a) => [a.id, a.earnedBy?.runId ?? null]));

describe('complete runs only (TASK-7.3 acceptance)', () => {
  it('a real full session is complete; one ended early, of an unknown scenario or a changed scenario id is not', () => {
    const played = playPolicy(classic, 'complete001', { name: 'p', halfSpreadTicks: 3, size: 1, requoteEverySec: 10 });
    const summary = historySummaryOf({ runId: 'classic-complete001', result: played.result, snapshot: played.snapshot, reveal: played.reveal }, classic, Date.UTC(2026, 11, 20));
    expect(summary.endedAtMs).toBe(120_000);
    expect(isComplete(summary)).toBe(true);
    expect(isComplete({ ...summary, endedAtMs: 119_999 })).toBe(false);
    expect(isComplete({ ...summary, modeId: 'nosuch' })).toBe(false);
    expect(isComplete({ ...summary, scenarioId: 'S02' })).toBe(false);
  });

  it('an incomplete run never sets a best, earns an achievement or extends a streak', () => {
    const early = (r: RunSummary) => ({ ...r, endedAtMs: r.endedAtMs - 1_000 });
    const h = newestFirst(early(full({ pnlMinor: 5_000, fillCount: 9 })), early(daily('2026-12-18')), early(daily('2026-12-19')), early(daily('2026-12-20')));
    expect(personalBests(h)).toEqual([]);
    expect(Object.values(earned(h)).every((v) => v === null)).toBe(true);
    expect(dailyStreak(h, '2026-12-20')).toEqual({ current: 0, longest: 0, lastDay: null });
  });
});

describe('personal bests (TASK-7.3.1)', () => {
  it('keeps one best per scenario version and engine version, the first run on a tie', () => {
    const a = full({ runId: 'classic-aaaaaaaa1', pnlMinor: 300 });
    const b = full({ runId: 'classic-aaaaaaaa2', pnlMinor: 900 });
    const tie = full({ runId: 'classic-aaaaaaaa3', pnlMinor: 900 });
    const otherEngine = full({ runId: 'classic-aaaaaaaa4', pnlMinor: 50, engineVersion: '0.2.0' });
    const otherVersion = full({ runId: 'classic-aaaaaaaa5', pnlMinor: 10, scenarioVersion: 1 });
    const bests = personalBests(newestFirst(a, b, tie, otherEngine, otherVersion));
    expect(bests.map((x) => [x.key, x.best.runId, x.completeRuns])).toEqual([
      ['S01@2/engine 0.3.0', 'classic-aaaaaaaa2', 3],
      ['S01@2/engine 0.2.0', 'classic-aaaaaaaa4', 1],
      ['S01@1/engine 0.3.0', 'classic-aaaaaaaa5', 1],
    ]);
  });
});

describe('achievements (TASK-7.3.2)', () => {
  it('fires each condition on its first qualifying full run, and not just below it', () => {
    expect(earned([])).toEqual({ first_session: null, in_the_green: null, steady_hands: null, clean_orders: null, explorer: null, all_scenarios: null, daily_player: null, three_day_streak: null });
    const flat = full({ runId: 'classic-flat00001' });
    const loss = full({ runId: 'classic-loss00001', pnlMinor: -1 });
    const green = full({ runId: 'classic-green0001', pnlMinor: 1 });
    const wobbly = full({ runId: 'classic-wobbly001', fillCount: 5, maxAbsChange: 4 });
    const steady = full({ runId: 'classic-steady001', fillCount: 5, maxAbsChange: 3, rejections: 2 });
    const clean = full({ runId: 'classic-clean0001', fillCount: 3, rejections: 0 });
    const e = earned(newestFirst(flat, loss, green, wobbly, steady, clean));
    expect(e).toMatchObject({ first_session: 'classic-flat00001', in_the_green: 'classic-green0001', steady_hands: 'classic-steady001', clean_orders: 'classic-wobbly001', explorer: null });
    const four = GAME_MODES.slice(0, 4).map((m) => full({ modeId: m.id, runId: `${m.id}-explore01` }));
    expect(earned(newestFirst(...four)).explorer).toBeNull();
    const all = GAME_MODES.map((m) => full({ modeId: m.id, runId: `${m.id}-explore01` }));
    const e2 = earned(newestFirst(...all));
    expect(e2.explorer).toBe(`${GAME_MODES[4]?.id ?? ''}-explore01`);
    expect(e2.all_scenarios).toBe(`${GAME_MODES[GAME_MODES.length - 1]?.id ?? ''}-explore01`);
  });

  it('daily player and three days running follow UTC challenge days, in any play order', () => {
    const d1 = daily('2026-12-18');
    const d3 = daily('2026-12-20');
    const d2late = daily('2026-12-19', { finishedDay: '2026-12-21' });
    expect(earned(newestFirst(d1, d3))).toMatchObject({ daily_player: d1.runId, three_day_streak: null });
    expect(earned(newestFirst(d1, d3, d2late)).three_day_streak).toBe(d2late.runId);
  });
});

describe('daily streak (TASK-7.3.3)', () => {
  it('counts back from today, keeps yesterday while today is open, and resets after a missed day', () => {
    const h = newestFirst(daily('2026-12-15'), daily('2026-12-17'), daily('2026-12-18'), daily('2026-12-19'));
    expect(dailyStreak(h, '2026-12-19')).toEqual({ current: 3, longest: 3, lastDay: '2026-12-19' });
    expect(dailyStreak(h, '2026-12-20')).toEqual({ current: 3, longest: 3, lastDay: '2026-12-19' });
    expect(dailyStreak(h, '2026-12-21')).toEqual({ current: 0, longest: 3, lastDay: '2026-12-19' });
    expect(dailyStreak([...h, full({ runId: 'classic-notdaily1' })], '2026-12-19').current).toBe(3);
  });
});

describe('reset (TASK-7.3 acceptance)', () => {
  it('deleting the run history clears personal bests, achievements and the streak', async () => {
    const backend = memoryBackend();
    const history = createHistoryStore({ backend });
    await history.ready;
    for (const r of [full({ pnlMinor: 10 }), daily('2026-12-19'), daily('2026-12-20')]) history.add(r);
    expect(personalBests(history.list()).length).toBeGreaterThan(0);
    expect(dailyStreak(history.list(), '2026-12-20').current).toBe(2);
    await history.clear();
    const reopened = createHistoryStore({ backend });
    await reopened.ready;
    for (const h of [history.list(), reopened.list()]) {
      expect(personalBests(h)).toEqual([]);
      expect(achievements(h, GAME_MODES.length).every((a) => a.earnedBy === null)).toBe(true);
      expect(dailyStreak(h, '2026-12-20')).toEqual({ current: 0, longest: 0, lastDay: null });
    }
  });
});
