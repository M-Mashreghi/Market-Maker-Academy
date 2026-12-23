import { describe, expect, it } from 'vitest';
import { playPolicy } from '../../app/referencePolicies';
import { memoryBackend } from '../../storage/backend';
import { createHistoryStore, HISTORY_KEY, isSummary } from '../history/historyStore';
import { GAME_MODES } from '../play/modes';
import { parseRunId, SEED_PATTERN } from '../play/runSetup';
import { createRunStore } from '../runs/runStore';
import { saveFinishedRun } from '../runs/savedRuns';
import { addDays, DAILY_CATALOG, dailyChallenge, dailyDayOfRun, dailyStatus, dayStartMs, utcDayOf } from './daily';

const challenge = (day: string) => {
  const c = dailyChallenge(day);
  if (!c.ok) throw new Error(c.message);
  return c.challenge;
};

describe('daily challenge selection (TASK-7.1)', () => {
  it('is a pure, pinned function of the UTC day (7.1.1, 7.1.2)', () => {
    // Pinned: changing these is a change for every player and needs a new catalog version.
    expect(['2026-01-01', '2026-12-23', '2026-12-24', '2027-06-15', '2099-12-31'].map((d) => `${challenge(d).mode.id} ${challenge(d).seed}`)).toEqual([
      'tournament d20260101d4f509',
      'tournament d202612238d008d',
      'inventory d202612244548d4',
      'rival d202706159eb0e0',
      'news d209912311f511c',
    ]);
    const c = challenge('2026-12-24');
    expect(c).toMatchObject({ id: 'daily-v1-2026-12-24', catalogVersion: 1, scenarioVersion: 1, runId: 'inventory-d202612244548d4', opensAtMs: Date.UTC(2026, 11, 24), closesAtMs: Date.UTC(2026, 11, 25) });
    expect(SEED_PATTERN.test(c.seed)).toBe(true);
    expect(parseRunId(c.runId)).toMatchObject({ ok: true, seed: c.seed });
    expect(dailyChallenge('2026-12-24')).toEqual(dailyChallenge('2026-12-24'));
  });

  it('pins every shipped scenario at its current version (bump the catalog version to change this)', () => {
    expect(DAILY_CATALOG.modes.map((m) => `${m.modeId}@${m.scenarioVersion}`).sort()).toEqual(GAME_MODES.map((m) => `${m.id}@${m.scenario.version}`).sort());
  });

  it('uses every scenario over a year', () => {
    const seen = new Set<string>();
    for (let d: string | null = '2027-01-01'; d !== null && d < '2028-01-01'; d = addDays(d, 1)) seen.add(challenge(d).mode.id);
    expect(seen.size).toBe(DAILY_CATALOG.modes.length);
  });

  it('refuses days that do not exist or are out of range', () => {
    for (const bad of ['2026-02-30', '2026-13-01', '2026-1-1', 'today', '2025-12-31', '2100-01-01', '']) expect(dailyChallenge(bad).ok).toBe(false);
    expect(dayStartMs('2028-02-29')).toBe(Date.UTC(2028, 1, 29));
    expect(dayStartMs('2027-02-29')).toBeNull();
  });

  it('recognises exactly the daily run of a day (7.1.3)', () => {
    const c = challenge('2027-06-15');
    expect(dailyDayOfRun(c.runId)).toBe('2027-06-15');
    expect(dailyDayOfRun(c.runId.replace('9eb0e0', '9eb0e1'))).toBeNull();
    expect(dailyDayOfRun(`classic-${c.seed}`)).toBeNull();
    expect(dailyDayOfRun('classic-00010f10ffab')).toBeNull();
  });

  it('opens at 00:00 UTC and becomes a past challenge at the next 00:00 UTC (7.1.3)', () => {
    const c = challenge('2026-12-24');
    expect(dailyStatus(c, Date.UTC(2026, 11, 23, 23, 59, 59, 999))).toBe('future');
    expect(dailyStatus(c, Date.UTC(2026, 11, 24))).toBe('today');
    expect(dailyStatus(c, Date.UTC(2026, 11, 24, 23, 59, 59, 999))).toBe('today');
    expect(dailyStatus(c, Date.UTC(2026, 11, 25))).toBe('past');
    expect(utcDayOf(Date.UTC(2026, 11, 24, 23, 59, 59, 999))).toBe('2026-12-24');
    expect(utcDayOf(Date.UTC(2026, 11, 25))).toBe('2026-12-25');
  });
});

describe('daily runs stay in the local history after the day changes (TASK-7.1.4)', () => {
  it('a finished daily run is summarised with its day, and survives a reload of the history', async () => {
    const c = challenge('2026-12-24');
    const played = playPolicy(c.mode, c.seed, { name: 'p', halfSpreadTicks: 3, size: 1, requoteEverySec: 10 });
    const backend = memoryBackend();
    const history = createHistoryStore({ backend });
    await history.ready;
    saveFinishedRun({ runId: c.runId, result: played.result, snapshot: played.snapshot, reveal: played.reveal }, createRunStore({ backend }), history, Date.UTC(2026, 11, 25, 0, 30));
    await history.settled();
    const entry = history.list()[0];
    expect(entry).toMatchObject({ runId: c.runId, dailyDay: '2026-12-24', finishedDay: '2026-12-25', pnlMinor: played.result.valuation.pnlMinor, fillCount: played.result.fillCount });
    expect(isSummary(entry)).toBe(true);
    const reopened = createHistoryStore({ backend });
    await reopened.ready;
    expect(reopened.list()).toEqual(history.list());
    await backend.set(HISTORY_KEY, { schemaVersion: 1, runs: [entry, { ...entry, pnlMinor: 1.5 }, 'x'] });
    const damaged = createHistoryStore({ backend });
    await damaged.ready;
    expect(damaged.list()).toHaveLength(1);
    expect(damaged.skipped()).toBe(2);
  });
});
