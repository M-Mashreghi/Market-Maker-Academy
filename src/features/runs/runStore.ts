/**
 * Saved runs (TASK-6.6.3): the replay records of recent finished runs, kept in
 * this browser (IndexedDB, else memory for this tab). Only records are saved,
 * never derived results: a saved run is re-simulated and verified before it is
 * shown. At most MAX_SAVED_RUNS are kept, newest first. When the browser
 * refuses a write (for example the storage quota is full), the oldest half is
 * dropped and the write retried once; if it still fails the runs stay in
 * memory for this tab and the state says so. Nothing is ever uploaded.
 */
import type { StorageState } from '../../content/progress';
import { memoryBackend, openBestBackend, type StorageBackend } from '../../storage/backend';
import { parseRecord, type ReplayRecord } from '../replay/replayRecord';

export const RUNS_KEY = 'runs';
export const MAX_SAVED_RUNS = 20;

interface SavedRuns {
  readonly schemaVersion: 1;
  readonly records: readonly ReplayRecord[];
}

export interface RunStore {
  readonly ready: Promise<void>;
  list(): readonly ReplayRecord[];
  find(runId: string): ReplayRecord | null;
  save(record: ReplayRecord): void;
  remove(runId: string): void;
  /** Deletes every saved run, in memory and in the browser. */
  clear(): Promise<void>;
  storage(): StorageState;
  /** Saved records that failed validation when loading, and were skipped. */
  skipped(): number;
  /** Resolves when every write so far has finished. */
  settled(): Promise<void>;
  subscribe(listener: () => void): () => void;
  version(): number;
}

/** Validate a stored value: unreadable entries are skipped, never trusted. */
export function parseSavedRuns(value: unknown): { readonly records: ReplayRecord[]; readonly skipped: number } | null {
  if (typeof value !== 'object' || value === null || (value as { schemaVersion?: unknown }).schemaVersion !== 1) return null;
  const raw = (value as { records?: unknown }).records;
  if (!Array.isArray(raw)) return null;
  const records: ReplayRecord[] = [];
  let skipped = 0;
  for (const r of raw.slice(0, MAX_SAVED_RUNS)) {
    const parsed = parseRecord(r);
    if (parsed.ok && !records.some((x) => x.runId === parsed.record.runId)) records.push(parsed.record);
    else skipped += 1;
  }
  return { records, skipped: skipped + Math.max(0, raw.length - MAX_SAVED_RUNS) };
}

export function createRunStore(options: { readonly backend?: Promise<StorageBackend> | StorageBackend } = {}): RunStore {
  let records: readonly ReplayRecord[] = [];
  let state: StorageState = 'loading';
  let skippedCount = 0;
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
      const value = (list: readonly ReplayRecord[]): SavedRuns => ({ schemaVersion: 1, records: list });
      try {
        await b.set(RUNS_KEY, value(records));
      } catch {
        // Quota or a blocked database: keep the newer half and try once more.
        records = records.slice(0, Math.max(1, Math.floor(records.length / 2)));
        try {
          await b.set(RUNS_KEY, value(records));
        } catch {
          state = 'memory';
        }
        changed();
      }
    });
  };
  const ready = (async () => {
    const b = await Promise.resolve(options.backend ?? openBestBackend()).catch(() => memoryBackend());
    let saved: unknown;
    try {
      saved = await b.get(RUNS_KEY);
    } catch {
      saved = undefined;
    }
    backend = b;
    const parsed = saved === undefined ? { records: [], skipped: 0 } : parseSavedRuns(saved);
    if (parsed === null) state = 'unreadable';
    else {
      // Runs saved while loading come first; then the stored ones.
      const merged = [...records, ...parsed.records.filter((r) => !records.some((x) => x.runId === r.runId))].slice(0, MAX_SAVED_RUNS);
      const grew = records.length > 0;
      records = merged;
      skippedCount = parsed.skipped;
      state = b.kind === 'indexeddb' ? 'saved' : 'memory';
      if (grew) persist();
    }
    changed();
  })();
  return {
    ready,
    list: () => records,
    find: (runId) => records.find((r) => r.runId === runId) ?? null,
    save(record) {
      records = [record, ...records.filter((r) => r.runId !== record.runId)].slice(0, MAX_SAVED_RUNS);
      changed();
      persist();
    },
    remove(runId) {
      if (!records.some((r) => r.runId === runId)) return;
      records = records.filter((r) => r.runId !== runId);
      changed();
      persist();
    },
    async clear() {
      records = [];
      skippedCount = 0;
      const b = backend;
      if (b !== null) {
        await writes;
        try {
          await b.delete(RUNS_KEY);
          if (state === 'unreadable') state = b.kind === 'indexeddb' ? 'saved' : 'memory';
        } catch {
          state = 'memory';
        }
      }
      changed();
    },
    storage: () => state,
    skipped: () => skippedCount,
    settled: () => writes,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    version: () => version,
  };
}

let shared: RunStore | null = null;
/** The app's saved-run store, opened on first use. */
export function appRuns(): RunStore {
  shared ??= createRunStore();
  return shared;
}
