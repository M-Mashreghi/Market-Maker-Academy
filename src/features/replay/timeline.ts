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
import { createEngine, isRejection, replayTimeline, type ReplayFrame } from '../../core/sim';
import type { DomainEvent, RunResult } from '../../core/types';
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
  | { readonly ok: true; readonly mode: GameMode; readonly frames: readonly ReplayFrame[]; readonly events: readonly DomainEvent[]; readonly fills: readonly FillMark[]; readonly result: RunResult }
  | { readonly ok: false; readonly reason: string };

const REASONS: Readonly<Record<string, string>> = {
  VERSION_MISMATCH: 'it was recorded with another engine version.',
  CORRUPTED_REPLAY: 'its action log does not fit this market, so it cannot have come from a real run.',
  INVALID_SCENARIO: 'its scenario cannot be loaded.',
};

/** Re-simulate a validated record and capture its frames; refuse anything that does not reproduce. */
export function buildTimeline(record: ReplayRecord, stepMs = DEFAULT_STEP_MS): Timeline {
  const mode = findMode(record.modeId);
  if (mode === undefined) return { ok: false, reason: `This replay is for a game mode that does not exist here (${record.modeId}).` };
  const { scenario } = mode;
  if (record.scenarioId !== scenario.id || record.scenarioVersion !== scenario.version) {
    return { ok: false, reason: `This replay was recorded on scenario ${record.scenarioId} version ${record.scenarioVersion}; this app has ${scenario.id} version ${scenario.version}.` };
  }
  const engineVersion = createEngine(mode.engineOptions).engineVersion;
  if (record.engineVersion !== engineVersion) return { ok: false, reason: `This replay was recorded with engine ${record.engineVersion}; this app runs engine ${engineVersion}.` };
  if (!Number.isSafeInteger(stepMs) || stepMs < 100) return { ok: false, reason: 'The replay step must be a whole number of at least 100 milliseconds.' };
  const t = replayTimeline(
    { scenario, seed: record.seed, engineVersion: record.engineVersion, actionLog: record.actionLog, endedAtMs: record.endedAtMs, endTapeCursor: record.endTapeCursor },
    stepMs,
    mode.engineOptions,
  );
  if (isRejection(t)) return { ok: false, reason: `This replay cannot be re-simulated: ${REASONS[t.code] ?? t.message}` };
  if (t.result.initialStateDigest !== record.initialStateDigest || t.result.finalEventDigest !== record.finalEventDigest || t.result.finalResultDigest !== record.finalResultDigest) {
    return { ok: false, reason: 'Re-simulating the recorded actions gives a different result, so this replay is not trusted.' };
  }
  const fills: FillMark[] = [];
  let frameIndex = 0;
  for (const e of t.events) {
    if (e.type !== 'fill') continue;
    const number = fills.length + 1;
    while ((t.frames[frameIndex]?.fillCount ?? Infinity) < number) frameIndex += 1;
    fills.push({ number, atMs: e.fill.at, frameIndex });
  }
  return { ok: true, mode, frames: t.frames, events: t.events, fills, result: t.result };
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
