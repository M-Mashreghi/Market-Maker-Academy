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
import { parseRecord, serializeRecord, type ReplayRecord } from '../replay/replayRecord';

export const RUN_FILE_FORMAT = 'market-maker-academy-run';
export const RUN_BUNDLE_FORMAT = 'market-maker-academy-runs';
export const RUN_FILE_VERSION = 1;
/** The largest file read at all, checked before parsing. */
export const MAX_IMPORT_BYTES = 4 * 1024 * 1024;
/** Most runs in one bundle (the same as the saved-run limit). */
export const MAX_BUNDLE_RUNS = 20;

export interface RunFile {
  readonly format: typeof RUN_FILE_FORMAT;
  readonly formatVersion: 1;
  readonly checksum: string;
  readonly record: ReplayRecord;
}

export interface RunBundle {
  readonly format: typeof RUN_BUNDLE_FORMAT;
  readonly formatVersion: 1;
  readonly runs: readonly RunFile[];
}

export const checksumOf = (record: ReplayRecord): string => sha256Hex(serializeRecord(record));

export function runFileOf(record: ReplayRecord): RunFile {
  return { format: RUN_FILE_FORMAT, formatVersion: RUN_FILE_VERSION, checksum: checksumOf(record), record };
}

/** Readable, stable JSON for a download (two-space indent; key order fixed by construction). */
export function exportRun(record: ReplayRecord): string {
  return `${JSON.stringify(runFileOf(record), null, 2)}\n`;
}

export function exportBundle(records: readonly ReplayRecord[]): string {
  const bundle: RunBundle = { format: RUN_BUNDLE_FORMAT, formatVersion: RUN_FILE_VERSION, runs: records.slice(0, MAX_BUNDLE_RUNS).map(runFileOf) };
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

export const fileNameOf = (record: ReplayRecord): string => `mma-run-${record.runId}.json`;

export type ImportedRun = { readonly record: ReplayRecord; readonly migrated: string | null };
export type ImportParse = { readonly ok: true; readonly runs: readonly ImportedRun[] } | { readonly ok: false; readonly problems: readonly string[] };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Older shapes this version can read, and how. A file from a newer format
 * version is refused rather than guessed at.
 *   - A bare replay record (`schemaVersion` 1, the TASK-6.1 shape, no
 *     wrapper): wrapped as format version 1; its checksum is computed, so
 *     only the digest check guards it.
 */
function migrate(value: Record<string, unknown>): { readonly file: Record<string, unknown>; readonly migrated: string | null } | { readonly problem: string } {
  if (value.format === undefined && value.schemaVersion === 1 && 'actionLog' in value) {
    const parsed = parseRecord(value);
    if (!parsed.ok) return { problem: `This bare replay record is not valid: ${parsed.problems.join('; ')}` };
    return { file: { ...runFileOf(parsed.record) }, migrated: 'Read as a bare replay record (an older shape) and wrapped in the current format.' };
  }
  if (value.format !== RUN_FILE_FORMAT) return { problem: `This is not a Market Maker Academy run file: "format" should be "${RUN_FILE_FORMAT}".` };
  if (typeof value.formatVersion !== 'number' || !Number.isSafeInteger(value.formatVersion) || value.formatVersion < 1) return { problem: '"formatVersion" must be a whole number of at least 1.' };
  if (value.formatVersion > RUN_FILE_VERSION) return { problem: `This file uses format version ${value.formatVersion}, made by a newer version of the app; this version reads up to ${RUN_FILE_VERSION}.` };
  return { file: value, migrated: null };
}

function readRunFile(value: unknown, where: string): { readonly run: ImportedRun } | { readonly problems: readonly string[] } {
  if (!isObject(value)) return { problems: [`${where}: expected an object.`] };
  const m = migrate(value);
  if ('problem' in m) return { problems: [`${where}: ${m.problem}`] };
  const extra = Object.keys(m.file).filter((k) => !['format', 'formatVersion', 'checksum', 'record'].includes(k));
  if (extra.length > 0) return { problems: [`${where}: unexpected fields ${extra.join(', ')}.`] };
  const parsed = parseRecord(m.file.record);
  if (!parsed.ok) return { problems: parsed.problems.map((p) => `${where}.record${p.startsWith('$') ? p.slice(1) : `: ${p}`}`) };
  if (typeof m.file.checksum !== 'string' || m.file.checksum !== checksumOf(parsed.record)) {
    return { problems: [`${where}: the checksum does not match the record, so the file was changed or damaged after export.`] };
  }
  return { run: { record: parsed.record, migrated: m.migrated } };
}

/** Parse an untrusted file's text: a single run, a bundle, or a bare record. Nothing is saved here. */
export function parseRunImport(text: string): ImportParse {
  if (text.length > MAX_IMPORT_BYTES) return { ok: false, problems: [`The file is larger than ${MAX_IMPORT_BYTES / (1024 * 1024)} MB, so it was not read.`] };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, problems: ['The file is not valid JSON.'] };
  }
  if (isObject(value) && value.format === RUN_BUNDLE_FORMAT) {
    if (value.formatVersion !== RUN_FILE_VERSION) return { ok: false, problems: [`This bundle uses format version ${String(value.formatVersion)}; this version reads ${RUN_FILE_VERSION}.`] };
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
