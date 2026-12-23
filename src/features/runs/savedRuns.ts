/**
 * Bridges finished runs and the saved-run store (TASK-6.6.3): a finished run
 * is saved as its replay record; a saved or imported record becomes a
 * finished run again only by re-simulation with every digest checked.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { fillRows } from '../account/account';
import { dailyDayOfRun, utcDayOf } from '../daily/daily';
import { appHistory, summaryOf, type HistoryStore, type RunSummary } from '../history/historyStore';
import { isShippedMode, type GameMode } from '../play/modes';
import { parseRunId } from '../play/runSetup';
import { recordOfRun, type ReplayRecord } from '../replay/replayRecord';
import { buildTimeline, finishedRunOf } from '../replay/timeline';
import { findFinishedRun, rememberFinishedRun, type FinishedRun } from '../result/finishedRuns';
import { appRuns, type RunStore } from './runStore';

/** Summary of a just-finished run for the local history, from the engine's own result and events. */
export function historySummaryOf(run: FinishedRun, mode: GameMode, nowMs: number): RunSummary {
  const start = mode.scenario.portfolio.initialInventory;
  const positions = [...fillRows(run.snapshot.events, mode.scenario).map((r) => r.positionAfter), run.result.finalPortfolio.position];
  return summaryOf(run.result, run.runId, mode.id, {
    maxAbsChange: Math.max(0, ...positions.map((p) => Math.abs(p - start))),
    rejections: run.snapshot.events.filter((e) => e.type === 'order_rejected').length,
    finishedDay: utcDayOf(nowMs),
    dailyDay: dailyDayOfRun(run.runId),
  });
}

/**
 * Keep the run for this tab, save its record and add it to the local history.
 * `nowMs` is the device clock, read here at the app boundary, only to date the
 * history entry (never to change the run).
 */
export function saveFinishedRun(run: FinishedRun, store: RunStore = appRuns(), history: HistoryStore = appHistory(), nowMs: number = Date.now()): void {
  rememberFinishedRun(run);
  const parsed = parseRunId(run.runId);
  // Community scenarios exist only in this tab, so their runs cannot be restored or compared later.
  if (!parsed.ok || !isShippedMode(parsed.mode.id)) return;
  store.save(recordOfRun(run.runId, parsed.mode.id, run.result));
  history.add(historySummaryOf(run, parsed.mode, nowMs));
}

export type Restored = { readonly ok: true; readonly run: FinishedRun } | { readonly ok: false; readonly reason: string };

/** Re-simulate a record; only a run whose digests all match comes back. */
export function restoreRun(record: ReplayRecord): Restored {
  const t = buildTimeline(record);
  return t.ok ? { ok: true, run: finishedRunOf(record, t) } : { ok: false, reason: t.reason };
}

export type RunLookup =
  | { readonly status: 'loading' }
  | { readonly status: 'missing' }
  | { readonly status: 'invalid'; readonly reason: string }
  | { readonly status: 'found'; readonly run: FinishedRun; readonly restored: boolean };

/** A finished run of this tab, else a saved one rebuilt from its record. */
export function useFinishedRun(runId: string, store: RunStore = appRuns()): RunLookup {
  useSyncExternalStore(store.subscribe, store.version);
  const ready = useStoreReady(store);
  const memory = findFinishedRun(runId);
  const record = memory === undefined && ready ? store.find(runId) : null;
  const restored = useMemo(() => (record === null ? null : restoreRun(record)), [record]);
  if (memory !== undefined) return { status: 'found', run: memory, restored: false };
  if (!ready) return { status: 'loading' };
  if (restored === null) return { status: 'missing' };
  return restored.ok ? { status: 'found', run: restored.run, restored: true } : { status: 'invalid', reason: restored.reason };
}

function useStoreReady(store: RunStore): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void store.ready.then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, [store]);
  return ready;
}

/** The replay record of a run of this tab, else a saved one (verified later by the replay itself). */
export function useRunRecord(runId: string, store: RunStore = appRuns()): { readonly status: 'loading' } | { readonly status: 'missing' } | { readonly status: 'found'; readonly record: ReplayRecord } {
  useSyncExternalStore(store.subscribe, store.version);
  const ready = useStoreReady(store);
  const memory = findFinishedRun(runId);
  const live = useMemo(() => {
    const p = parseRunId(runId);
    return memory !== undefined && p.ok ? recordOfRun(runId, p.mode.id, memory.result) : null;
  }, [memory, runId]);
  if (live !== null) return { status: 'found', record: live };
  if (!ready) return { status: 'loading' };
  const saved = store.find(runId);
  return saved === null ? { status: 'missing' } : { status: 'found', record: saved };
}
