/**
 * Deterministic re-simulation for replays (TASK-6.1.2). A replay record is run
 * again by the engine at exactly the recorded tape positions
 * (`replayTimeline`, the same path as `replayRun`), which captures a public
 * frame every `stepMs` of virtual time and after every action. Frames are the
 * snapshot checkpoints, so scrubbing never re-simulates. The result must
 * reproduce the recorded digests exactly, or the replay is refused.
 *
 * Frames hold only the public player view (what the player saw), never hidden
 * values; the debrief's separate reveal is not part of a replay.
 */
import type { MarketSample, RunSnapshot } from '../../app/adapter';
import { createEngine, isRejection, replayTimeline, type ReplayFrame, type RunReveal } from '../../core/sim';
import type { DomainEvent, PublicRunView, RunResult } from '../../core/types';
import type { FinishedRun } from '../result/finishedRuns';
import { findMode, type GameMode } from '../play/modes';
import type { ReplayRecord } from './replayRecord';

export type { ReplayFrame } from '../../core/sim';
export const DEFAULT_STEP_MS = 1_000;

export interface FillMark {
  /** 1-based number of the fill, in order. */
  readonly number: number;
  readonly atMs: number;
  /** The first frame that shows this fill. */
  readonly frameIndex: number;
}

export type Timeline =
  | { readonly ok: true; readonly mode: GameMode; readonly frames: readonly ReplayFrame[]; readonly events: readonly DomainEvent[]; readonly fills: readonly FillMark[]; readonly result: RunResult; readonly finalView: PublicRunView; readonly reveal: RunReveal | null }
  | { readonly ok: false; readonly reason: string };

const REASONS: Readonly<Record<string, string>> = {
  VERSION_MISMATCH: 'it was recorded with another engine version.',
  CORRUPTED_REPLAY: 'its action log does not fit this market, so it cannot have come from a real run.',
  INVALID_SCENARIO: 'its scenario cannot be loaded.',
};

/**
 * Which recorded digest the re-simulation failed (TASK-6.7.6), checked in the
 * order they are produced, so the message points at the first difference.
 */
export function digestMismatch(record: Pick<ReplayRecord, 'initialStateDigest' | 'finalEventDigest' | 'finalResultDigest'>, result: Pick<RunResult, 'initialStateDigest' | 'finalEventDigest' | 'finalResultDigest'>): string | null {
  if (result.initialStateDigest !== record.initialStateDigest) return 'The starting market does not match the record (its seed, scenario or starting digest was changed), so this replay is not trusted.';
  if (result.finalEventDigest !== record.finalEventDigest) return 'Re-simulating the recorded actions gives a different result: the events differ from the recorded run, so this replay is not trusted.';
  if (result.finalResultDigest !== record.finalResultDigest) return 'Re-simulating the recorded actions gives a different result: the events match but the final result differs, so this replay is not trusted.';
  return null;
}

/** Re-simulate a validated record and capture its frames; refuse anything that does not reproduce. */
export function buildTimeline(record: ReplayRecord, stepMs = DEFAULT_STEP_MS): Timeline {
  const mode = findMode(record.modeId);
  if (mode === undefined) return { ok: false, reason: `This replay is for a game mode that does not exist here (${record.modeId}).` };
  const { scenario } = mode;
  if (record.scenarioId !== scenario.id || record.scenarioVersion !== scenario.version) {
    return { ok: false, reason: `This replay was recorded on scenario ${record.scenarioId} version ${record.scenarioVersion}; this app has ${scenario.id} version ${scenario.version}.` };
  }
  const lengthMs = scenario.durationVirtualSec * 1_000;
  if (record.endedAtMs > lengthMs) return { ok: false, reason: `This replay claims to end at ${record.endedAtMs} ms, after the ${lengthMs} ms session of scenario ${scenario.id} ends.` };
  const engineVersion = createEngine(mode.engineOptions).engineVersion;
  if (record.engineVersion !== engineVersion) return { ok: false, reason: `This replay was recorded with engine ${record.engineVersion}; this app runs engine ${engineVersion}.` };
  if (!Number.isSafeInteger(stepMs) || stepMs < 100) return { ok: false, reason: 'The replay step must be a whole number of at least 100 milliseconds.' };
  const t = replayTimeline(
    { scenario, seed: record.seed, engineVersion: record.engineVersion, actionLog: record.actionLog, endedAtMs: record.endedAtMs, endTapeCursor: record.endTapeCursor },
    stepMs,
    mode.engineOptions,
  );
  if (isRejection(t)) return { ok: false, reason: `This replay cannot be re-simulated: ${REASONS[t.code] ?? t.message}` };
  const mismatch = digestMismatch(record, t.result);
  if (mismatch !== null) return { ok: false, reason: mismatch };
  const fills: FillMark[] = [];
  let frameIndex = 0;
  for (const e of t.events) {
    if (e.type !== 'fill') continue;
    const number = fills.length + 1;
    while ((t.frames[frameIndex]?.fillCount ?? Infinity) < number) frameIndex += 1;
    fills.push({ number, atMs: e.fill.at, frameIndex });
  }
  return { ok: true, mode, frames: t.frames, events: t.events, fills, result: t.result, finalView: t.finalView, reveal: t.reveal };
}

/** The index of the last frame at or before `atMs` (frames are in time order). */
export function frameAt(frames: readonly ReplayFrame[], atMs: number): number {
  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if ((frames[mid]?.atMs ?? Infinity) <= atMs) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/**
 * A finished run rebuilt from a verified record (TASK-6.6): the debrief then
 * works for saved and imported runs. Samples are the replay frames (one per
 * second and per action), so path measures such as the largest fall can be a
 * little coarser than in the live debrief; fills, events, the result and the
 * reveal are exact. Command delays are not recorded, so the delay summary is
 * left out.
 */
export function finishedRunOf(record: ReplayRecord, t: Extract<Timeline, { ok: true }>): FinishedRun {
  const samples: MarketSample[] = t.frames.map((f) => ({
    at: f.atMs,
    bidTicks: f.bids[0]?.priceTicks ?? null,
    askTicks: f.asks[0]?.priceTicks ?? null,
    lastTradeTicks: f.lastTradeTicks,
    markTicks: f.markTicks,
    othersTradeTicks: null,
    cashMinor: f.portfolio.cashMinor,
    position: f.portfolio.position,
  }));
  const snapshot: RunSnapshot = { view: t.finalView, samples, events: t.events, latencyMs: 0, pending: [], dropped: [], delivered: [] };
  return { runId: record.runId, result: t.result, snapshot, reveal: t.reveal };
}
