/**
 * Portable seeded PRNG `mma-sfc32-v1` (TASK-1.2, ADR-0007 "PRNG encoding").
 *
 * - Generator: sfc32 (Small Fast Counter, 128-bit state) using only 32-bit
 *   integer operations (`| 0`, `>>> 0`, shifts), so every JS engine produces
 *   identical output.
 * - Seed normalization: the seed must be 1..256 Unicode code points with no
 *   lone surrogates. State word i (i = 0..3) is the 32-bit FNV-1a hash of the
 *   UTF-8 bytes of `"mma-sfc32-v1#" + i + ":" + seed`. The generator is then
 *   advanced 12 times and those outputs are discarded.
 * - Substreams: `deriveStream(seed, name)` normalizes `seed + "/" + name`, so a
 *   new stream never shifts existing ones.
 * - State is an immutable value; every draw returns the next state. This makes
 *   snapshots and replays trivial and forbids hidden mutation.
 *
 * Reference vectors are pinned in prng-vectors.json and independently
 * reproduced by scripts/reference/prng_reference.py. Changing any output
 * requires a new algorithm id and an engine version bump.
 */
import { LIMITS } from '../types';
import { ok, reject, type Result } from '../domain/result';

export const PRNG_ALGORITHM_ID = 'mma-sfc32-v1';

export interface PrngState {
  readonly algorithm: typeof PRNG_ALGORITHM_ID;
  readonly a: number;
  readonly b: number;
  readonly c: number;
  readonly d: number;
}

export interface Draw<T> {
  readonly value: T;
  readonly state: PrngState;
}

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;
const WARMUP_ROUNDS = 12;
const MAX_STREAM_NAME_LENGTH = 64;

/** UTF-8 bytes of a string, or null if it contains a lone surrogate. Pure: no TextEncoder. */
export function utf8Bytes(text: string): number[] | null {
  const bytes: number[] = [];
  for (const char of text) {
    const cp = char.codePointAt(0) ?? 0;
    if (cp >= 0xd800 && cp <= 0xdfff) return null;
    if (cp < 0x80) bytes.push(cp);
    else if (cp < 0x800) bytes.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    else if (cp < 0x10000) bytes.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    else bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
  }
  return bytes;
}

/** 32-bit FNV-1a over bytes, as an unsigned 32-bit integer. */
export function fnv1a32(bytes: readonly number[]): number {
  let hash = FNV_OFFSET;
  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

function step(s: PrngState): Draw<number> {
  let { a, b, c, d } = s;
  const t = (((a + b) | 0) + d) | 0;
  d = (d + 1) | 0;
  a = b ^ (b >>> 9);
  b = (c + (c << 3)) | 0;
  c = (c << 21) | (c >>> 11);
  c = (c + t) | 0;
  return { value: t >>> 0, state: Object.freeze({ algorithm: PRNG_ALGORITHM_ID, a, b, c, d }) };
}

function fromNormalizedSeed(text: string): Result<PrngState> {
  const words: number[] = [];
  for (let i = 0; i < 4; i += 1) {
    const bytes = utf8Bytes(`${PRNG_ALGORITHM_ID}#${i}:${text}`);
    if (bytes === null) return reject('INVALID_SEED');
    words.push(fnv1a32(bytes) | 0);
  }
  let state: PrngState = Object.freeze({ algorithm: PRNG_ALGORITHM_ID, a: words[0] ?? 0, b: words[1] ?? 0, c: words[2] ?? 0, d: words[3] ?? 0 });
  for (let i = 0; i < WARMUP_ROUNDS; i += 1) state = step(state).state;
  return ok(state);
}

function isValidSeed(seed: unknown): seed is string {
  if (typeof seed !== 'string') return false;
  const length = [...seed].length;
  return length >= 1 && length <= LIMITS.maxSeedLength && utf8Bytes(seed) !== null;
}

/** Create the root generator for a run seed. Invalid seeds are rejected with INVALID_SEED. */
export function createPrng(seed: unknown): Result<PrngState> {
  return isValidSeed(seed) ? fromNormalizedSeed(seed) : reject('INVALID_SEED');
}

/** Independent named substream (e.g. "agent/noise-1"). Names: 1..64 of [A-Za-z0-9_./-]. */
export function deriveStream(seed: unknown, name: string): Result<PrngState> {
  if (!isValidSeed(seed) || !/^[A-Za-z0-9_./-]+$/.test(name) || name.length > MAX_STREAM_NAME_LENGTH) return reject('INVALID_SEED');
  return fromNormalizedSeed(`${seed}/${name}`);
}

/** Next unsigned 32-bit integer in [0, 2^32). */
export function nextUint32(state: PrngState): Draw<number> {
  return step(state);
}

/**
 * Unbiased integer in [0, bound) by rejection sampling. `bound` must be an
 * integer in [1, 2^32]. The number of raw draws consumed is deterministic.
 */
export function nextIntBelow(state: PrngState, bound: number): Draw<number> {
  if (!Number.isInteger(bound) || bound < 1 || bound > 2 ** 32) throw new RangeError('nextIntBelow: bound must be an integer in [1, 2^32].');
  const limit = 2 ** 32 - (2 ** 32 % bound); // largest multiple of bound that fits
  let current = state;
  for (;;) {
    const draw = step(current);
    current = draw.state;
    if (draw.value < limit) return { value: draw.value % bound, state: current };
  }
}

/** Unbiased integer in [min, max] (inclusive). */
export function nextIntInRange(state: PrngState, min: number, max: number): Draw<number> {
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max || max - min >= 2 ** 32) {
    throw new RangeError('nextIntInRange: need safe integers with min <= max and a span below 2^32.');
  }
  const draw = nextIntBelow(state, max - min + 1);
  return { value: min + draw.value, state: draw.state };
}

/** First `count` raw outputs (for vectors and diagnostics). */
export function sampleUint32(state: PrngState, count: number): number[] {
  const out: number[] = [];
  let current = state;
  for (let i = 0; i < count; i += 1) {
    const draw = step(current);
    out.push(draw.value);
    current = draw.state;
  }
  return out;
}
