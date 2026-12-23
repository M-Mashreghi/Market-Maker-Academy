/**
 * Personal bests, achievements and streaks (TASK-7.3), computed from the local
 * run history only. Everything here is local to this browser and
 * self-reported: nothing is verified by a server.
 *
 * Only complete runs count: a run whose session ran to its scheduled end
 * (`endedAtMs` equals the scenario's session length). A session ended early,
 * an unknown scenario, or a run of another scenario version still appears in
 * the history but never sets a best, earns an achievement or extends a streak.
 */
import { findMode, isShippedMode } from '../play/modes';
import { addDays } from '../daily/daily';
import type { RunSummary } from './historyStore';

export function isComplete(run: RunSummary): boolean {
  const mode = findMode(run.modeId);
  return mode !== undefined && isShippedMode(run.modeId) && mode.scenario.id === run.scenarioId && run.endedAtMs === mode.scenario.durationVirtualSec * 1_000;
}

export interface PersonalBest {
  /** Bests are kept per scenario version and engine version: other versions are different markets. */
  readonly key: string;
  readonly modeId: string;
  readonly scenarioId: string;
  readonly scenarioVersion: number;
  readonly engineVersion: string;
  readonly best: RunSummary;
  readonly completeRuns: number;
}

export function personalBests(history: readonly RunSummary[]): PersonalBest[] {
  const groups = new Map<string, { best: RunSummary; count: number }>();
  // Oldest first, so the first run to reach a best keeps it on a tie.
  for (const run of [...history].reverse()) {
    if (!isComplete(run)) continue;
    const key = `${run.scenarioId}@${run.scenarioVersion}/engine ${run.engineVersion}`;
    const g = groups.get(key);
    if (g === undefined) groups.set(key, { best: run, count: 1 });
    else groups.set(key, { best: run.pnlMinor > g.best.pnlMinor ? run : g.best, count: g.count + 1 });
  }
  return [...groups.entries()]
    .map(([key, g]) => ({ key, modeId: g.best.modeId, scenarioId: g.best.scenarioId, scenarioVersion: g.best.scenarioVersion, engineVersion: g.best.engineVersion, best: g.best, completeRuns: g.count }))
    .sort((a, b) => a.scenarioId.localeCompare(b.scenarioId) || b.scenarioVersion - a.scenarioVersion);
}

export interface AchievementSpec {
  readonly id: string;
  readonly title: string;
  readonly condition: string;
}

export interface Achievement extends AchievementSpec {
  /** The run that earned it (oldest qualifying), or null when not earned yet. */
  readonly earnedBy: RunSummary | null;
}

const SCENARIO_COUNT_EXPLORER = 5;

export const ACHIEVEMENTS: readonly AchievementSpec[] = [
  { id: 'first_session', title: 'First full session', condition: 'Play any scenario until its session ends.' },
  { id: 'in_the_green', title: 'In the green', condition: 'Finish a full session with a profit after fees.' },
  { id: 'steady_hands', title: 'Steady hands', condition: 'Finish a full session with at least 5 fills while never holding more than 3 units away from where you started.' },
  { id: 'clean_orders', title: 'Clean orders', condition: 'Finish a full session with at least 3 fills and no refused order.' },
  { id: 'explorer', title: 'Explorer', condition: `Finish full sessions in ${SCENARIO_COUNT_EXPLORER} different scenarios.` },
  { id: 'all_scenarios', title: 'Every market', condition: 'Finish a full session in every scenario.' },
  { id: 'daily_player', title: 'Daily player', condition: 'Finish a daily challenge session.' },
  { id: 'three_day_streak', title: 'Three days running', condition: 'Finish the daily challenges of three consecutive UTC days.' },
];

/** Consecutive-day runs of daily challenges, by challenge day (UTC). */
function dailyDays(complete: readonly RunSummary[]): string[] {
  return [...new Set(complete.flatMap((r) => (r.dailyDay === null ? [] : [r.dailyDay])))].sort();
}

export function achievements(history: readonly RunSummary[], scenarioCount: number): Achievement[] {
  const complete = [...history].reverse().filter(isComplete); // oldest first
  const first = (test: (r: RunSummary) => boolean) => complete.find(test) ?? null;
  const nthDistinct = (n: number): RunSummary | null => {
    const seen = new Set<string>();
    for (const r of complete) {
      seen.add(r.scenarioId);
      if (seen.size >= n) return r;
    }
    return null;
  };
  /** The first run after which three consecutive challenge days are finished, in whatever order they were played. */
  const streakRun = (): RunSummary | null => {
    const done = new Set<string>();
    for (const r of complete) {
      if (r.dailyDay === null) continue;
      done.add(r.dailyDay);
      for (const startOffset of [-2, -1, 0]) {
        const window = [0, 1, 2].map((k) => addDays(r.dailyDay ?? '', startOffset + k));
        if (window.every((d) => d !== null && done.has(d))) return r;
      }
    }
    return null;
  };
  const earned: Record<string, RunSummary | null> = {
    first_session: first(() => true),
    in_the_green: first((r) => r.pnlMinor > 0),
    steady_hands: first((r) => r.fillCount >= 5 && r.maxAbsChange <= 3),
    clean_orders: first((r) => r.fillCount >= 3 && r.rejections === 0),
    explorer: nthDistinct(SCENARIO_COUNT_EXPLORER),
    all_scenarios: nthDistinct(scenarioCount),
    daily_player: first((r) => r.dailyDay !== null),
    three_day_streak: streakRun(),
  };
  return ACHIEVEMENTS.map((a) => ({ ...a, earnedBy: earned[a.id] ?? null }));
}

export interface Streak {
  /** Consecutive UTC challenge days finished, ending today or yesterday (today not yet played does not break it). */
  readonly current: number;
  readonly longest: number;
  readonly lastDay: string | null;
}

/**
 * Daily streak policy (TASK-7.3.3): a day counts when that day's daily
 * challenge was finished to the end, whenever it was played. The current
 * streak runs back from today (or from yesterday, if today's is not finished
 * yet); a day without a finished challenge resets it to 0. Missing a day costs
 * nothing else.
 */
export function dailyStreak(history: readonly RunSummary[], today: string): Streak {
  const days = dailyDays(history.filter(isComplete));
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  const done = new Set(days);
  let cursor: string | null = done.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (cursor !== null && done.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { current, longest, lastDay: days[days.length - 1] ?? null };
}
