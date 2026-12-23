/**
 * Local run history (TASK-7.1.4, 7.3). One small summary per finished run,
 * taken from the engine's own result at the moment the run finished (never
 * from an imported claim), kept in this browser only. Summaries outlive the
 * 20 saved replay records, so daily challenges, personal bests and streaks
 * stay available after the date changes. At most MAX_HISTORY, newest first.
 */
import type { StorageState } from '../../content/progress';
import type { RunResult } from '../../core/types';
import { memoryBackend, openBestBackend, type StorageBackend } from '../../storage/backend';

export const HISTORY_KEY = 'history';
export const MAX_HISTORY = 1_000;

export interface RunSummary {
  readonly runId: string;
  readonly modeId: string;
  readonly scenarioId: string;
  readonly scenarioVersion: number;
  readonly engineVersion: string;
  readonly seed: string;
  readonly pnlMinor: number;
  readonly fillCount: number;
  readonly feesMinor: number;
  readonly endedAtMs: number;
  /** Largest absolute position change from the start, in units. */
  readonly maxAbsChange: number;
  /** Orders the engine refused. */
  readonly rejections: number;
  /** UTC day on this device's clock when the run finished. */
  readonly finishedDay: string;
  /** The daily challenge day this run was, or null. */
  readonly dailyDay: string | null;
  readonly finalResultDigest: string;
}

export function summaryOf(result: RunResult, runId: string, modeId: string, extra: { readonly maxAbsChange: number; readonly rejections: number; readonly finishedDay: string; readonly dailyDay: string | null }): RunSummary {
  return {
    runId,
    modeId,
    scenarioId: result.scenarioId,
    scenarioVersion: result.scenarioVersion,
    engineVersion: result.engineVersion,
    seed: result.seed,
    pnlMinor: result.valuation.pnlMinor,
    fillCount: result.fillCount,
    feesMinor: result.totalFeesMinor,
    endedAtMs: result.endedAtMs,
    ...extra,
    finalResultDigest: result.finalResultDigest,
  };
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const DAYTEXT = /^\d{4}-\d{2}-\d{2}$/;
const int = (v: unknown, min = Number.MIN_SAFE_INTEGER) => Number.isSafeInteger(v) && (v as number) >= min;

export function isSummary(v: unknown): v is RunSummary {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.runId === 'string' && ID.test(s.runId) &&
    typeof s.modeId === 'string' && ID.test(s.modeId) &&
    typeof s.scenarioId === 'string' && ID.test(s.scenarioId) &&
    int(s.scenarioVersion, 1) &&
    typeof s.engineVersion === 'string' && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(s.engineVersion) &&
    typeof s.seed === 'string' && s.seed.length >= 1 && s.seed.length <= 256 &&
    int(s.pnlMinor) && int(s.fillCount, 0) && int(s.feesMinor, 0) && int(s.endedAtMs, 0) && int(s.maxAbsChange, 0) && int(s.rejections, 0) &&
    typeof s.finishedDay === 'string' && DAYTEXT.test(s.finishedDay) &&
    (s.dailyDay === null || (typeof s.dailyDay === 'string' && DAYTEXT.test(s.dailyDay))) &&
    typeof s.finalResultDigest === 'string' && /^[0-9a-f]{64}$/.test(s.finalResultDigest)
  );
}

export interface HistoryStore {
  readonly ready: Promise<void>;
  list(): readonly RunSummary[];
  add(summary: RunSummary): void;
  /** Replaces the whole history with validated entries (restore from a backup, TASK-7.6.6). */
  replace(next: readonly RunSummary[]): Promise<void>;
  clear(): Promise<void>;
  storage(): StorageState;
  skipped(): number;
  settled(): Promise<void>;
  subscribe(listener: () => void): () => void;
  version(): number;
}

export function createHistoryStore(options: { readonly backend?: Promise<StorageBackend> | StorageBackend } = {}): HistoryStore {
  let runs: readonly RunSummary[] = [];
  let state: StorageState = 'loading';
  let skipped = 0;
  let backend: StorageBackend | null = null;
  let version = 0;
  let writes: Promise<void> = Promise.resolve();
  const listeners = new Set<() => void>();
  const changed = () => {
    version += 1;
    for (const l of listeners) l();
  };
  const persist = () => {
    const b = backend;
    if (b === null || state === 'unreadable') return;
    writes = writes.then(async () => {
      try {
        await b.set(HISTORY_KEY, { schemaVersion: 1, runs });
      } catch {
        state = 'memory';
        changed();
      }
    });
  };
  const ready = (async () => {
    const b = await Promise.resolve(options.backend ?? openBestBackend()).catch(() => memoryBackend());
    let saved: unknown;
    try {
      saved = await b.get(HISTORY_KEY);
    } catch {
      saved = undefined;
    }
    backend = b;
    if (saved === undefined) state = b.kind === 'indexeddb' ? 'saved' : 'memory';
    else if (typeof saved !== 'object' || saved === null || (saved as { schemaVersion?: unknown }).schemaVersion !== 1 || !Array.isArray((saved as { runs?: unknown }).runs)) state = 'unreadable';
    else {
      const raw = (saved as { runs: unknown[] }).runs.slice(0, MAX_HISTORY);
      const valid = raw.filter(isSummary);
      skipped = raw.length - valid.length;
      runs = [...runs, ...valid].slice(0, MAX_HISTORY);
      state = b.kind === 'indexeddb' ? 'saved' : 'memory';
    }
    if (runs.length > 0 && state !== 'unreadable') persist();
    changed();
  })();
  return {
    ready,
    list: () => runs,
    add(summary) {
      runs = [summary, ...runs].slice(0, MAX_HISTORY);
      changed();
      persist();
    },
    async replace(next) {
      await writes;
      if (state === 'unreadable' && backend !== null) state = backend.kind === 'indexeddb' ? 'saved' : 'memory';
      runs = next.filter(isSummary).slice(0, MAX_HISTORY);
      changed();
      persist();
      await writes;
    },
    async clear() {
      runs = [];
      skipped = 0;
      const b = backend;
      if (b !== null) {
        await writes;
        try {
          await b.delete(HISTORY_KEY);
          if (state === 'unreadable') state = b.kind === 'indexeddb' ? 'saved' : 'memory';
        } catch {
          state = 'memory';
        }
      }
      changed();
    },
    storage: () => state,
    skipped: () => skipped,
    settled: () => writes,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    version: () => version,
  };
}

let shared: HistoryStore | null = null;
export function appHistory(): HistoryStore {
  shared ??= createHistoryStore();
  return shared;
}
