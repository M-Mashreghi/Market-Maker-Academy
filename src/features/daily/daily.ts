/**
 * The daily challenge (TASK-7.1; REPLAY_PROTOCOL.md "URL and offline
 * constraints"). Pure functions of a UTC calendar day: the app passes the day
 * in from the device clock at its boundary, so every browser on the same UTC
 * day gets the same scenario and seed, with no server.
 *
 * Derivation (version 1), with H = SHA-256 hex of "mma-daily/v1/<YYYY-MM-DD>":
 *   - scenario: DAILY_CATALOG.modes[ parseInt(H[6..14], 16) mod length ]
 *   - seed: "d" + YYYYMMDD + H[0..6] (15 lower-case letters and digits)
 *   - id: "daily-v1-<YYYY-MM-DD>"; open from 00:00 UTC that day until 00:00
 *     UTC the next day. After that it is a past challenge: still playable,
 *     labelled as past, never deleted.
 * The catalog pins each scenario's version. Changing the list or a pinned
 * version requires a new catalog version (a test enforces it), so an old
 * day's challenge never silently becomes a different market.
 */
import { sha256Hex } from '../../core/sim';
import { findMode, type GameMode } from '../play/modes';
import { runIdFor } from '../play/runSetup';

export const DAILY_CATALOG = {
  version: 1,
  salt: 'mma-daily',
  modes: [
    { modeId: 'classic', scenarioVersion: 2 },
    { modeId: 'tightwide', scenarioVersion: 1 },
    { modeId: 'inventory', scenarioVersion: 1 },
    { modeId: 'informed', scenarioVersion: 3 },
    { modeId: 'news', scenarioVersion: 1 },
    { modeId: 'drought', scenarioVersion: 1 },
    { modeId: 'rival', scenarioVersion: 1 },
    { modeId: 'latency', scenarioVersion: 1 },
    { modeId: 'storm', scenarioVersion: 2 },
    { modeId: 'tournament', scenarioVersion: 1 },
  ],
} as const;

/** The first and last days a challenge exists for. */
export const FIRST_DAILY_DAY = '2026-01-01';
export const LAST_DAILY_DAY = '2099-12-31';
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** UTC calendar day ("YYYY-MM-DD") of an epoch time in ms. */
export function utcDayOf(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10);
}

/** Start of a UTC day in epoch ms, or null if the text is not a real calendar day. */
export function dayStartMs(day: string): number | null {
  const m = DAY.exec(day);
  if (m === null) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return utcDayOf(ms) === day ? ms : null;
}

export function addDays(day: string, n: number): string | null {
  const start = dayStartMs(day);
  return start === null ? null : utcDayOf(start + n * DAY_MS);
}

export interface DailyChallenge {
  readonly id: string;
  readonly day: string;
  readonly catalogVersion: number;
  readonly mode: GameMode;
  /** The scenario version this day was set for. */
  readonly scenarioVersion: number;
  readonly seed: string;
  readonly runId: string;
  readonly opensAtMs: number;
  readonly closesAtMs: number;
}

export type DailyParse = { readonly ok: true; readonly challenge: DailyChallenge } | { readonly ok: false; readonly message: string };

export function dailyChallenge(day: string): DailyParse {
  const start = dayStartMs(day);
  if (start === null) return { ok: false, message: `"${day.slice(0, 20)}" is not a calendar day written as YYYY-MM-DD.` };
  if (day < FIRST_DAILY_DAY || day > LAST_DAILY_DAY) return { ok: false, message: `Daily challenges exist from ${FIRST_DAILY_DAY} to ${LAST_DAILY_DAY}.` };
  const hash = sha256Hex(`${DAILY_CATALOG.salt}/v${DAILY_CATALOG.version}/${day}`);
  const pick = DAILY_CATALOG.modes[Number.parseInt(hash.slice(6, 14), 16) % DAILY_CATALOG.modes.length];
  const mode = pick === undefined ? undefined : findMode(pick.modeId);
  if (pick === undefined || mode === undefined) return { ok: false, message: 'This app does not include the scenario set for that day.' };
  const seed = `d${day.replaceAll('-', '')}${hash.slice(0, 6)}`;
  return {
    ok: true,
    challenge: {
      id: `daily-v${DAILY_CATALOG.version}-${day}`,
      day,
      catalogVersion: DAILY_CATALOG.version,
      mode,
      scenarioVersion: pick.scenarioVersion,
      seed,
      runId: runIdFor(mode.id, seed),
      opensAtMs: start,
      closesAtMs: start + DAY_MS,
    },
  };
}

/** The day a run id belongs to, if it is exactly that day's daily challenge; else null. */
export function dailyDayOfRun(runId: string): string | null {
  const m = /^([a-z]+)-d(\d{4})(\d{2})(\d{2})[0-9a-f]{6}$/.exec(runId);
  if (m === null) return null;
  const day = `${m[2]}-${m[3]}-${m[4]}`;
  const c = dailyChallenge(day);
  return c.ok && c.challenge.runId === runId ? day : null;
}

export type DailyStatus = 'today' | 'past' | 'future';

/** Where a challenge stands relative to the device's current UTC day. */
export function dailyStatus(challenge: DailyChallenge, nowMs: number): DailyStatus {
  if (nowMs < challenge.opensAtMs) return 'future';
  return nowMs < challenge.closesAtMs ? 'today' : 'past';
}
