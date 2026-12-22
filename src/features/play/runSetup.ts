/**
 * Run setup and metadata (TASK-2.2.4).
 *
 * A run is fully identified by its mode and seed, so the run id in the URL is
 * `<mode>-<seed>` (for example `#/play/classic-3f9a0c2b7d1e`). Opening the same
 * link rebuilds exactly the same market: same scenario version, same engine
 * version, same seed, same events. The metadata record names all of them so a
 * run can be reproduced, replayed (TASK-6.1) or reported.
 *
 * Only `newSeed` touches randomness, through an injected byte source (the
 * browser's `crypto.getRandomValues` in the UI); everything else is pure.
 */
import { createEngine, ENGINE_VERSION, isRejection } from '../../core/sim';
import type { EngineApi, RunState } from '../../core/types';
import { findMode, GAME_MODES, type GameMode, type GameModeId } from './modes';

/** Lower-case letters and digits; 8 to 32 characters. */
export const SEED_PATTERN = /^[a-z0-9]{8,32}$/;
export const SEED_LENGTH = 12;

export interface RunMetadata {
  readonly runId: string;
  readonly modeId: GameModeId;
  readonly modeTitle: string;
  readonly scenarioId: string;
  readonly scenarioVersion: number;
  /** Schema version of the scenario file (TASK-4.1.4). */
  readonly scenarioSchemaVersion: number;
  readonly engineVersion: string;
  readonly seed: string;
}

export type RunIdParse =
  | { readonly ok: true; readonly mode: GameMode; readonly seed: string }
  | { readonly ok: false; readonly message: string };

/** A fresh seed of SEED_LENGTH hex characters from the given random bytes. */
export function newSeed(randomBytes: (length: number) => Uint8Array): string {
  const bytes = randomBytes(SEED_LENGTH / 2);
  if (bytes.length !== SEED_LENGTH / 2) throw new Error('The random source returned the wrong number of bytes.');
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function runIdFor(modeId: GameModeId, seed: string): string {
  if (!SEED_PATTERN.test(seed)) throw new Error(`Seed must be 8 to 32 lower-case letters or digits; got ${JSON.stringify(seed)}.`);
  return `${modeId}-${seed}`;
}

/** Split a run id into its mode and seed, with a message a player can act on when it is malformed. */
export function parseRunId(runId: string): RunIdParse {
  const dash = runId.indexOf('-');
  if (dash < 0) return { ok: false, message: 'A run link must look like "classic-3f9a0c2b7d1e": a mode name, a dash and a seed.' };
  const mode = findMode(runId.slice(0, dash));
  if (mode === undefined) return { ok: false, message: `This run link names a game mode that does not exist. The modes are ${GAME_MODES.map((m) => m.id).join(', ')}.` };
  const seed = runId.slice(dash + 1);
  if (!SEED_PATTERN.test(seed)) return { ok: false, message: 'The seed in this run link must be 8 to 32 lower-case letters or digits.' };
  return { ok: true, mode, seed };
}

export function runMetadata(mode: GameMode, seed: string): RunMetadata {
  return {
    runId: runIdFor(mode.id, seed),
    modeId: mode.id,
    modeTitle: mode.title,
    scenarioId: mode.scenario.id,
    scenarioVersion: mode.scenario.version,
    scenarioSchemaVersion: mode.scenarioSchemaVersion,
    engineVersion: ENGINE_VERSION,
    seed,
  };
}

export interface StartedRun {
  readonly api: EngineApi;
  readonly state: RunState;
  readonly metadata: RunMetadata;
}

/** Create and start the run a run id describes; the first round is then ready. */
export function startRunFromId(runId: string): StartedRun | { readonly error: string } {
  const parsed = parseRunId(runId);
  if (!parsed.ok) return { error: parsed.message };
  const api = createEngine(parsed.mode.engineOptions);
  const created = api.createRun(parsed.mode.scenario, parsed.seed);
  if (isRejection(created)) return { error: created.message };
  const started = api.start(created);
  if (started.rejection !== null) return { error: started.rejection.message };
  return { api, state: started.state, metadata: runMetadata(parsed.mode, parsed.seed) };
}
