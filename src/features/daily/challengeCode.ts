/**
 * Challenge codes (TASK-7.2). A code names a market, never a result:
 *
 *   c1_<modeId>_<scenarioVersion>_<seed>_<check>
 *
 * where `check` is the first 6 hex digits of SHA-256 of everything before it.
 * Every part is bounded (mode 1-12 letters, version 1-9999, seed 8-32
 * lower-case letters or digits), so a code is at most 60 characters and fits
 * a hash route parameter: `#/challenge/<code>` works on any static host,
 * GitHub Pages included, with no server. Decoding never throws; anything else
 * is refused with a reason. A code carries no score, name or progress.
 */
import { sha256Hex } from '../../core/sim';
import { findMode, type GameMode } from '../play/modes';
import { runIdFor, SEED_PATTERN } from '../play/runSetup';

export const CHALLENGE_CODE_VERSION = 1;
export const MAX_CHALLENGE_CODE_LENGTH = 64;
const MODE = /^[a-z]{1,12}$/;
const CODE = /^c(\d{1,3})_([a-z]{1,12})_(\d{1,4})_([a-z0-9]{8,32})_([0-9a-f]{6})$/;

const checkOf = (body: string) => sha256Hex(body).slice(0, 6);

export function challengeCode(modeId: string, scenarioVersion: number, seed: string): string {
  if (!MODE.test(modeId) || !Number.isSafeInteger(scenarioVersion) || scenarioVersion < 1 || scenarioVersion > 9999 || !SEED_PATTERN.test(seed)) {
    throw new Error('A challenge code needs a mode id of 1 to 12 letters, a scenario version from 1 to 9999 and a valid seed.');
  }
  const body = `c${CHALLENGE_CODE_VERSION}_${modeId}_${scenarioVersion}_${seed}`;
  return `${body}_${checkOf(body)}`;
}

export interface DecodedChallenge {
  readonly mode: GameMode;
  readonly scenarioVersion: number;
  readonly seed: string;
  readonly runId: string;
  /** False when this app's scenario version differs from the one in the code. */
  readonly sameVersion: boolean;
}

export type ChallengeParse = { readonly ok: true; readonly challenge: DecodedChallenge } | { readonly ok: false; readonly message: string };

/** Decode an untrusted code: bounded, checked, never throws. */
export function decodeChallengeCode(input: unknown): ChallengeParse {
  if (typeof input !== 'string' || input.length === 0) return { ok: false, message: 'There is no challenge code.' };
  if (input.length > MAX_CHALLENGE_CODE_LENGTH) return { ok: false, message: `A challenge code is at most ${MAX_CHALLENGE_CODE_LENGTH} characters.` };
  const m = CODE.exec(input);
  if (m === null) return { ok: false, message: 'This is not a challenge code: it should look like c1_classic_2_3f9a0c2b7d1e_a1b2c3.' };
  const [, version, modeId = '', scenarioVersion = '', seed = '', check] = m;
  if (Number(version) !== CHALLENGE_CODE_VERSION) return { ok: false, message: `This code uses challenge code version ${version}; this app reads version ${CHALLENGE_CODE_VERSION}.` };
  if (checkOf(input.slice(0, input.lastIndexOf('_'))) !== check) return { ok: false, message: 'This code was mistyped or changed: its check digits do not match.' };
  const mode = findMode(modeId);
  if (mode === undefined) return { ok: false, message: `This code names a scenario that is not in this app (${modeId}).` };
  const v = Number(scenarioVersion);
  if (v < 1) return { ok: false, message: 'The scenario version in this code must be at least 1.' };
  return { ok: true, challenge: { mode, scenarioVersion: v, seed, runId: runIdFor(mode.id, seed), sameVersion: mode.scenario.version === v } };
}

/**
 * Full link for a code. The page's own address is passed in at the app
 * boundary (for example `location.origin + location.pathname`), so the link
 * works wherever the static site is served.
 */
/** This page's address without its hash, read at the app boundary ('' outside a browser). */
export function currentPageUrl(): string {
  return typeof location === 'undefined' ? '' : `${location.origin}${location.pathname}`;
}

export function challengeLink(pageUrl: string, code: string): string {
  return `${pageUrl.split('#')[0] ?? ''}#/challenge/${code}`;
}
