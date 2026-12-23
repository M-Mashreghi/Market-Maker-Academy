/**
 * Run files (TASK-6.6.1, 6.6.2). A run is exported as versioned JSON: the
 * replay record (scenario reference, engine version, seed, normalized action
 * log, end point and the engine's digests) wrapped with a format name, a
 * format version and a SHA-256 checksum of the record's canonical text.
 *
 * Imports are untrusted data. In order: the byte size is checked before
 * parsing; the JSON is parsed without evaluating anything; older shapes are
 * migrated (see MIGRATIONS); the checksum is compared; the record is validated
 * field by field; and finally the run is re-simulated and every digest must
 * match. Only then is anything saved or shown. Each refusal says why.
 */
import { sha256Hex } from '../../core/sim';
import { parseRecord, scanJsonText, serializeRecord, type ReplayRecord } from '../replay/replayRecord';

export const RUN_FILE_FORMAT = 'market-maker-academy-run';
export const RUN_BUNDLE_FORMAT = 'market-maker-academy-runs';
/** Major format version written and read. */
export const RUN_FILE_VERSION = 1;
/** Highest minor version of the current major this version knows; minors only add optional top-level fields. */
export const RUN_FILE_MINOR = 1;
/** Written into every exported file (format 1.1 adds this optional field; 1.0 readers ignore it). */
export const RUN_FILE_NOTE = 'Self-reported run record: the seed and your actions. Any result is recomputed by replay when imported; it is not a verified score.';
/** The largest file read at all, checked before parsing. */
export const MAX_IMPORT_BYTES = 4 * 1024 * 1024;
/** Most runs in one bundle (the same as the saved-run limit). */
export const MAX_BUNDLE_RUNS = 20;

export interface RunFile {
  readonly format: typeof RUN_FILE_FORMAT;
  readonly formatVersion: string | number;
  readonly note?: string;
  readonly checksum: string;
  readonly record: ReplayRecord;
}

export interface RunBundle {
  readonly format: typeof RUN_BUNDLE_FORMAT;
  readonly formatVersion: string;
  readonly note: string;
  readonly runs: readonly RunFile[];
}

export const checksumOf = (record: ReplayRecord): string => sha256Hex(serializeRecord(record));

export function runFileOf(record: ReplayRecord): RunFile {
  return { format: RUN_FILE_FORMAT, formatVersion: `${RUN_FILE_VERSION}.${RUN_FILE_MINOR}`, note: RUN_FILE_NOTE, checksum: checksumOf(record), record };
}

/** Readable, stable JSON for a download (two-space indent; key order fixed by construction). */
export function exportRun(record: ReplayRecord): string {
  return `${JSON.stringify(runFileOf(record), null, 2)}\n`;
}

export function exportBundle(records: readonly ReplayRecord[]): string {
  const bundle: RunBundle = { format: RUN_BUNDLE_FORMAT, formatVersion: `${RUN_FILE_VERSION}.${RUN_FILE_MINOR}`, note: RUN_FILE_NOTE, runs: records.slice(0, MAX_BUNDLE_RUNS).map(runFileOf) };
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

export const fileNameOf = (record: ReplayRecord): string => `mma-run-${record.runId}.json`;

export type ImportedRun = { readonly record: ReplayRecord; readonly migrated: string | null };
export type ImportParse = { readonly ok: true; readonly runs: readonly ImportedRun[] } | { readonly ok: false; readonly problems: readonly string[] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export type FormatVersion = { readonly major: number; readonly minor: number };

/**
 * `formatVersion` is a whole number (the major version, minor 0) or "major.minor"
 * text (TASK-6.7.1). Anything else is refused.
 */
export function readFormatVersion(v: unknown): FormatVersion | null {
  if (typeof v === 'number') return Number.isSafeInteger(v) && v >= 1 && v <= 999 ? { major: v, minor: 0 } : null;
  if (typeof v !== 'string') return null;
  const m = /^(\d{1,3})\.(\d{1,3})$/.exec(v);
  if (m === null) return null;
  const major = Number(m[1]);
  return major >= 1 ? { major, minor: Number(m[2]) } : null;
}

const FILE_KEYS = ['format', 'formatVersion', 'checksum', 'record'];
/** Optional fields by the minor version that added them. */
const OPTIONAL_KEYS: Readonly<Record<string, number>> = { note: 1 };

/**
 * The upgrade policy (TASK-6.7.1; DATA_CONTRACTS.md "Run file versions"):
 *   - A newer major version is refused: its meaning may have changed.
 *   - The same major with a newer minor is read: minors may only add optional
 *     top-level fields, which are ignored and reported (the checksum covers the
 *     record, and the record schema itself never changes within a major).
 *   - The same major and a known minor: unknown fields are refused.
 *   - Older shapes are migrated by a tested step, never guessed:
 *       * a bare replay record (`schemaVersion` 1, the TASK-6.1 shape, no
 *         wrapper) is wrapped as format 1.0; it has no checksum, so only the
 *         replay digests guard it.
 */
function migrate(value: Record<string, unknown>): { readonly file: Record<string, unknown>; readonly migrated: string | null } | { readonly problem: string } {
  if (value.format === undefined && value.schemaVersion === 1 && 'actionLog' in value) {
    const parsed = parseRecord(value);
    if (!parsed.ok) return { problem: `This bare replay record is not valid: ${parsed.problems.join('; ')}` };
    return { file: { ...runFileOf(parsed.record) }, migrated: 'Read as a bare replay record (an older shape) and wrapped in the current format.' };
  }
  if (value.format !== RUN_FILE_FORMAT) return { problem: `This is not a Market Maker Academy run file: "format" should be "${RUN_FILE_FORMAT}".` };
  const version = readFormatVersion(value.formatVersion);
  if (version === null) return { problem: '"formatVersion" must be a whole number of at least 1, or text such as "1.0".' };
  if (version.major > RUN_FILE_VERSION) return { problem: `This file uses format version ${version.major}, made by a newer version of the app; this version reads up to ${RUN_FILE_VERSION}.` };
  if (version.major < RUN_FILE_VERSION) return { problem: `Format version ${version.major} has no upgrade step in this version.` };
  const known = (k: string) => FILE_KEYS.includes(k) || ((OPTIONAL_KEYS[k] ?? Infinity) <= version.minor && typeof value[k] === 'string' && (value[k] as string).length <= 500);
  const extra = Object.keys(value).filter((k) => !known(k));
  if (version.minor <= RUN_FILE_MINOR) {
    if (extra.length > 0) return { problem: `unexpected fields ${extra.join(', ')}.` };
    return { file: Object.fromEntries(FILE_KEYS.map((k) => [k, value[k]])), migrated: null };
  }
  const knownFields = Object.fromEntries(FILE_KEYS.map((k) => [k, value[k]]));
  return { file: knownFields, migrated: `Read a file of format ${version.major}.${version.minor} (newer than ${RUN_FILE_VERSION}.${RUN_FILE_MINOR}); ${extra.length === 0 ? 'it had no extra fields' : `its extra fields ${extra.join(', ')} were ignored`}.` };
}

function readRunFile(value: unknown, where: string): { readonly run: ImportedRun } | { readonly problems: readonly string[] } {
  if (!isObject(value)) return { problems: [`${where}: expected an object.`] };
  const m = migrate(value);
  if ('problem' in m) return { problems: [`${where}: ${m.problem}`] };
  const parsed = parseRecord(m.file.record);
  if (!parsed.ok) return { problems: parsed.problems.map((p) => `${where}.record${p.startsWith('$') ? p.slice(1) : `: ${p}`}`) };
  if (typeof m.file.checksum !== 'string' || m.file.checksum !== checksumOf(parsed.record)) {
    return { problems: [`${where}: the checksum does not match the record, so the file was changed or damaged after export.`] };
  }
  return { run: { record: parsed.record, migrated: m.migrated } };
}

/** Parse an untrusted file's text: a single run, a bundle, or a bare record. Nothing is saved here. */
export function parseRunImport(text: string): ImportParse {
  const tooBig = { ok: false, problems: [`The file is larger than ${MAX_IMPORT_BYTES / (1024 * 1024)} MB, so it was not read.`] } as const;
  // Characters first (cheap), then the exact UTF-8 byte count.
  if (text.length > MAX_IMPORT_BYTES || new TextEncoder().encode(text).length > MAX_IMPORT_BYTES) return tooBig;
  const unsafe = scanJsonText(text);
  if (unsafe !== null) return { ok: false, problems: [unsafe] };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, problems: ['The file is not valid JSON.'] };
  }
  if (isObject(value) && value.format === RUN_BUNDLE_FORMAT) {
    const version = readFormatVersion(value.formatVersion);
    if (version === null || version.major !== RUN_FILE_VERSION) return { ok: false, problems: [`This bundle uses format version ${String(value.formatVersion)}; this version reads major version ${RUN_FILE_VERSION}.`] };
    if (!Array.isArray(value.runs) || value.runs.length === 0) return { ok: false, problems: ['The bundle has no runs.'] };
    if (value.runs.length > MAX_BUNDLE_RUNS) return { ok: false, problems: [`The bundle has ${value.runs.length} runs; at most ${MAX_BUNDLE_RUNS} are read.`] };
    const runs: ImportedRun[] = [];
    const problems: string[] = [];
    value.runs.forEach((r, i) => {
      const read = readRunFile(r, `runs[${i}]`);
      if ('run' in read) runs.push(read.run);
      else problems.push(...read.problems);
    });
    return problems.length > 0 ? { ok: false, problems } : { ok: true, runs };
  }
  const read = readRunFile(value, '$');
  return 'run' in read ? { ok: true, runs: [read.run] } : { ok: false, problems: read.problems };
}
