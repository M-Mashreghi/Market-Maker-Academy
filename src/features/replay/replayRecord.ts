/**
 * Replay records (TASK-6.1.1, 6.1.4). Everything needed to re-simulate a
 * finished run: the versioned scenario reference, the engine version, the seed,
 * the normalized action log and where the session ended, plus the digests the
 * engine computed. Nothing derived (events, P&L) is stored as truth: a replay
 * recomputes it and compares digests.
 *
 * Serialization is canonical JSON (sorted keys, no whitespace), so the same
 * record always gives the same text, whatever order its fields were built in.
 */
import { canonicalJson } from '../../core/sim';
import { LIMITS, type ActionRecord, type RunResult } from '../../core/types';

export const REPLAY_RECORD_SCHEMA_VERSION = 1;
/** The largest serialized record read at all (REPLAY_PROTOCOL.md "Safe imports"). */
export const MAX_RECORD_BYTES = 2 * 1024 * 1024;

export interface ReplayRecord {
  readonly schemaVersion: 1;
  readonly runId: string;
  readonly modeId: string;
  readonly scenarioId: string;
  readonly scenarioVersion: number;
  readonly engineVersion: string;
  readonly seed: string;
  readonly actionLog: readonly ActionRecord[];
  readonly endedAtMs: number;
  readonly endTapeCursor: number;
  readonly initialStateDigest: string;
  readonly finalEventDigest: string;
  readonly finalResultDigest: string;
}

export function recordOfRun(runId: string, modeId: string, result: RunResult): ReplayRecord {
  return Object.freeze({
    schemaVersion: 1,
    runId,
    modeId,
    scenarioId: result.scenarioId,
    scenarioVersion: result.scenarioVersion,
    engineVersion: result.engineVersion,
    seed: result.seed,
    actionLog: result.actionLog,
    endedAtMs: result.endedAtMs,
    endTapeCursor: result.endTapeCursor,
    initialStateDigest: result.initialStateDigest,
    finalEventDigest: result.finalEventDigest,
    finalResultDigest: result.finalResultDigest,
  });
}

/** Stable text of a record: canonical JSON, independent of key order or object identity. */
export function serializeRecord(record: ReplayRecord): string {
  return canonicalJson(record);
}

/** Deepest nesting a record or run file needs is 5 (bundle, run, record, action, payload); allow some room. */
export const MAX_JSON_DEPTH = 8;
/** More significant digits than this cannot all be kept by a JSON number. */
const MAX_SIGNIFICANT_DIGITS = 15;

/**
 * Checks untrusted JSON text before it is parsed (TASK-6.7.2, 6.7.3): nesting
 * deeper than MAX_JSON_DEPTH, and numbers whose digits a JavaScript number
 * would silently change (such as 9007199254740993), are refused. Returns a
 * problem or null. Runs in one pass and never evaluates anything.
 */
export function scanJsonText(text: string, maxDepth = MAX_JSON_DEPTH): string | null {
  let depth = 0;
  let inString = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    if (inString) {
      if (c === 92) i += 1; // backslash: skip the escaped character
      else if (c === 34) inString = false;
      continue;
    }
    if (c === 34) inString = true;
    else if (c === 123 || c === 91) {
      depth += 1;
      if (depth > maxDepth) return `The data is nested more than ${maxDepth} levels deep.`;
    } else if (c === 125 || c === 93) depth -= 1;
    else if (c === 45 || (c >= 48 && c <= 57)) {
      const match = /^-?(\d+)(?:\.(\d+))?(?:[eE][+-]?\d+)?/.exec(text.slice(i, i + 400));
      if (match !== null) {
        const digits = `${match[1] ?? ''}${match[2] ?? ''}`.replace(/^0+/, '').replace(/0+$/, '');
        if (digits.length > MAX_SIGNIFICANT_DIGITS) return `The number ${match[0].slice(0, 40)} has more digits than can be kept exactly.`;
        i += match[0].length - 1;
      }
    }
  }
  return null;
}

export type RecordParse = { readonly ok: true; readonly record: ReplayRecord } | { readonly ok: false; readonly problems: readonly string[] };

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const DIGEST = /^[0-9a-f]{64}$/;
const ACTION_KINDS = new Set(['place_limit', 'place_market', 'cancel']);
const PAYLOAD_KEYS: Readonly<Record<string, readonly string[]>> = {
  place_limit: ['orderId', 'side', 'priceTicks', 'quantity', 'tapeCursor'],
  place_market: ['orderId', 'side', 'quantity', 'tapeCursor'],
  cancel: ['orderId', 'tapeCursor'],
};
const RECORD_KEYS = ['schemaVersion', 'runId', 'modeId', 'scenarioId', 'scenarioVersion', 'engineVersion', 'seed', 'actionLog', 'endedAtMs', 'endTapeCursor', 'initialStateDigest', 'finalEventDigest', 'finalResultDigest'];
const MAX_TIME_MS = 24 * 60 * 60 * 1_000;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const describe = (v: unknown) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'string' ? `string ${JSON.stringify(v.length > 40 ? `${v.slice(0, 40)}...` : v)}` : `${typeof v} ${String(v)}`);

/**
 * Validate an untrusted record (parsed JSON or text) before any replay. Every
 * problem names the field, the expectation and what was found. Nothing is
 * executed and nothing is trusted: the replay still recomputes the result.
 */
export function parseRecord(input: unknown): RecordParse {
  let value = input;
  if (typeof input === 'string') {
    if (input.length > MAX_RECORD_BYTES) return { ok: false, problems: [`$: the record is larger than ${MAX_RECORD_BYTES} bytes`] };
    const unsafe = scanJsonText(input);
    if (unsafe !== null) return { ok: false, problems: [`$: ${unsafe}`] };
    try {
      value = JSON.parse(input) as unknown;
    } catch {
      return { ok: false, problems: ['$: not valid JSON'] };
    }
  }
  if (!isObject(value)) return { ok: false, problems: [`$: expected an object, found ${describe(value)}`] };
  const problems: string[] = [];
  const need = (path: string, ok: boolean, expected: string, found: unknown) => {
    if (!ok) problems.push(`$.${path}: expected ${expected}, found ${describe(found)}`);
  };
  for (const key of Object.keys(value)) if (!RECORD_KEYS.includes(key)) problems.push(`$: unexpected property "${key}"`);
  for (const key of RECORD_KEYS) if (!(key in value)) problems.push(`$: missing required property "${key}"`);
  if (problems.length > 0) return { ok: false, problems };
  const v = value;
  const int = (x: unknown, min: number, max: number) => Number.isSafeInteger(x) && (x as number) >= min && (x as number) <= max;
  need('schemaVersion', v.schemaVersion === REPLAY_RECORD_SCHEMA_VERSION, `${REPLAY_RECORD_SCHEMA_VERSION} (this app reads replay records v${REPLAY_RECORD_SCHEMA_VERSION})`, v.schemaVersion);
  for (const key of ['runId', 'modeId', 'scenarioId']) need(key, typeof v[key] === 'string' && ID.test(v[key]), 'letters, digits, "_" or "-" (1 to 64)', v[key]);
  need('scenarioVersion', int(v.scenarioVersion, 1, 1_000_000), 'a whole number from 1', v.scenarioVersion);
  need('engineVersion', typeof v.engineVersion === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v.engineVersion), 'a version such as 0.3.0', v.engineVersion);
  need('seed', typeof v.seed === 'string' && v.seed.length >= 1 && v.seed.length <= LIMITS.maxSeedLength, `a seed of 1 to ${LIMITS.maxSeedLength} characters`, v.seed);
  need('endedAtMs', int(v.endedAtMs, 0, MAX_TIME_MS), 'a whole number of milliseconds within a day', v.endedAtMs);
  need('endTapeCursor', int(v.endTapeCursor, 0, 10_000_000), 'a whole number from 0', v.endTapeCursor);
  for (const key of ['initialStateDigest', 'finalEventDigest', 'finalResultDigest']) need(key, typeof v[key] === 'string' && DIGEST.test(v[key]), '64 lower-case hex characters', v[key]);
  const log = v.actionLog;
  if (!Array.isArray(log)) need('actionLog', false, 'an array', log);
  else if (log.length > LIMITS.maxActionLogLength) problems.push(`$.actionLog: at most ${LIMITS.maxActionLogLength} actions, found ${log.length}`);
  else {
    let lastAt = 0;
    let lastCursor = 0;
    for (const [i, a] of log.entries()) {
      const path = `actionLog[${i}]`;
      if (!isObject(a)) {
        need(path, false, 'an object', a);
        break;
      }
      const extra = Object.keys(a).filter((k) => !['seq', 'virtualTimestamp', 'kind', 'payload'].includes(k));
      if (extra.length > 0) problems.push(`$.${path}: unexpected property "${extra[0] ?? ''}"`);
      need(`${path}.seq`, a.seq === i, `${i} (actions are numbered from 0 without gaps)`, a.seq);
      need(`${path}.kind`, typeof a.kind === 'string' && ACTION_KINDS.has(a.kind), 'place_limit, place_market or cancel', a.kind);
      need(`${path}.virtualTimestamp`, int(a.virtualTimestamp, lastAt, MAX_TIME_MS), `a whole number of milliseconds, not before ${lastAt}`, a.virtualTimestamp);
      if (!isObject(a.payload)) need(`${path}.payload`, false, 'an object', a.payload);
      else if (typeof a.kind === 'string' && ACTION_KINDS.has(a.kind)) {
        const keys = PAYLOAD_KEYS[a.kind] ?? [];
        for (const k of Object.keys(a.payload)) if (!keys.includes(k)) problems.push(`$.${path}.payload: unexpected property "${k}"`);
        for (const k of keys) {
          const x = a.payload[k];
          if (k === 'tapeCursor') need(`${path}.payload.tapeCursor`, int(x, lastCursor, 10_000_000), `a whole number, not below ${lastCursor}`, x);
          // The engine logs refused commands too (any short scalar) and refuses them again on replay.
          else need(`${path}.payload.${k}`, x === null || (typeof x === 'number' && Number.isFinite(x) && Math.abs(x) <= Number.MAX_SAFE_INTEGER) || (typeof x === 'string' && x.length <= 64), 'a number, short text or null', x);
        }
        if (typeof a.payload.tapeCursor === 'number') lastCursor = a.payload.tapeCursor;
      }
      if (typeof a.virtualTimestamp === 'number') lastAt = a.virtualTimestamp;
      if (problems.length >= 20) break;
    }
  }
  if (int(v.endedAtMs, 0, MAX_TIME_MS) && Array.isArray(log) && log.length > 0) {
    const last = log[log.length - 1] as { virtualTimestamp?: unknown } | undefined;
    if (typeof last?.virtualTimestamp === 'number' && last.virtualTimestamp > (v.endedAtMs as number)) problems.push('$.endedAtMs: the session cannot end before its last action');
  }
  if (int(v.endTapeCursor, 0, 10_000_000) && Array.isArray(log) && log.length > 0) {
    const last = log[log.length - 1] as { payload?: { tapeCursor?: unknown } } | undefined;
    const cursor = last?.payload?.tapeCursor;
    if (typeof cursor === 'number' && cursor > (v.endTapeCursor as number)) problems.push('$.endTapeCursor: the session cannot end before the tape position of its last action');
  }
  return problems.length > 0 ? { ok: false, problems } : { ok: true, record: Object.freeze(structuredClone(v)) as unknown as ReplayRecord };
}
