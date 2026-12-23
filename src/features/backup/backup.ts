/**
 * Back up and restore everything this browser keeps (TASK-7.6.6): learning
 * progress, run history and saved runs, in one file. There is no account,
 * so this file is how a player moves to another browser or recovers after
 * clearing site data. Nothing is uploaded.
 *
 * Restoring is checked like any import: size and structure first, then each
 * part on its own. Saved runs must replay to their digests. History entries
 * cannot be replayed (they outlive their replay records), so a restored
 * history is the player's own self-reported record, as the file says.
 */
import { EMPTY_PROGRESS, parseProgress, type ProgressRecord } from '../../content/progress';
import { isSummary, MAX_HISTORY, type RunSummary } from '../history/historyStore';
import { scanJsonText, type ReplayRecord } from '../replay/replayRecord';
import { parseRunImport, runFileOf, MAX_BUNDLE_RUNS, RUN_BUNDLE_FORMAT, type RunFile } from '../runs/runFile';

export const BACKUP_FORMAT = 'market-maker-academy-backup';
export const BACKUP_VERSION = '1.0';
export const MAX_BACKUP_BYTES = 8 * 1024 * 1024;
export const BACKUP_NOTE = 'Self-reported local data from Market Maker Academy. Saved runs are re-simulated on restore; progress and history are not verified by anyone.';

export interface Backup {
  readonly format: typeof BACKUP_FORMAT;
  readonly formatVersion: string;
  readonly note: string;
  readonly progress: ProgressRecord;
  readonly history: readonly RunSummary[];
  readonly runs: readonly RunFile[];
}

export function exportBackup(progress: ProgressRecord, history: readonly RunSummary[], records: readonly ReplayRecord[]): string {
  const backup: Backup = { format: BACKUP_FORMAT, formatVersion: BACKUP_VERSION, note: BACKUP_NOTE, progress, history, runs: records.slice(0, MAX_BUNDLE_RUNS).map(runFileOf) };
  return `${JSON.stringify(backup, null, 2)}\n`;
}

export interface ParsedBackup {
  readonly progress: ProgressRecord;
  readonly history: readonly RunSummary[];
  readonly records: readonly ReplayRecord[];
  /** History entries that failed validation and were left out. */
  readonly skippedHistory: number;
}

export type BackupParse = { readonly ok: true; readonly backup: ParsedBackup } | { readonly ok: false; readonly problems: readonly string[] };

export function parseBackup(text: string): BackupParse {
  const refuse = (...problems: string[]) => ({ ok: false, problems }) as const;
  if (text.length > MAX_BACKUP_BYTES || new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) return refuse(`The file is larger than ${MAX_BACKUP_BYTES / (1024 * 1024)} MB, so it was not read.`);
  const unsafe = scanJsonText(text);
  if (unsafe !== null) return refuse(unsafe);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return refuse('The file is not valid JSON.');
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return refuse('A backup is a JSON object.');
  const v = value as Record<string, unknown>;
  if (v.format !== BACKUP_FORMAT) return refuse(`This is not a Market Maker Academy backup: "format" should be "${BACKUP_FORMAT}".`);
  const m = typeof v.formatVersion === 'string' ? /^(\d{1,3})\.(\d{1,3})$/.exec(v.formatVersion) : null;
  if (m === null) return refuse('"formatVersion" must be text such as "1.0".');
  if (Number(m[1]) !== 1) return refuse(`This backup uses format version ${v.formatVersion}; this version reads 1.x.`);
  const progress = v.progress === undefined ? EMPTY_PROGRESS : parseProgress(v.progress);
  if (progress === null) return refuse('The learning progress in this backup is damaged or from another version.');
  if (!Array.isArray(v.history)) return refuse('"history" must be a list.');
  if (v.history.length > MAX_HISTORY) return refuse(`The history has more than ${MAX_HISTORY} entries.`);
  const history = v.history.filter(isSummary);
  if (!Array.isArray(v.runs)) return refuse('"runs" must be a list.');
  let records: ReplayRecord[] = [];
  if (v.runs.length > 0) {
    const runs = parseRunImport(JSON.stringify({ format: RUN_BUNDLE_FORMAT, formatVersion: 1, runs: v.runs }));
    if (!runs.ok) return refuse(...runs.problems.map((p) => `Saved runs: ${p}`));
    records = runs.runs.map((r) => r.record);
  }
  return { ok: true, backup: { progress, history, records, skippedHistory: v.history.length - history.length } };
}
