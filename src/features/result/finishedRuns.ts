/**
 * Finished runs of this page visit (TASK-2.7). Memory only: nothing is stored,
 * so a reload forgets them. Saved history arrives with the storage tasks.
 */
import type { RunSnapshot } from '../../app/adapter';
import type { RunReveal } from '../../core/sim';
import type { RunResult } from '../../core/types';

export interface FinishedRun {
  readonly runId: string;
  readonly result: RunResult;
  readonly snapshot: RunSnapshot;
  /** Hidden information, when the scenario reveals it after the run. */
  readonly reveal: RunReveal | null;
}

const runs = new Map<string, FinishedRun>();

/** Keep the latest attempt per run id. */
export function rememberFinishedRun(run: FinishedRun): void {
  // Re-inserting moves a replayed run id to the end, so "most recent" stays true.
  runs.delete(run.runId);
  runs.set(run.runId, run);
}

export function findFinishedRun(runId: string): FinishedRun | undefined {
  return runs.get(runId);
}

/** Every finished run of this tab, most recent first. */
export function listFinishedRuns(): readonly FinishedRun[] {
  return [...runs.values()].reverse();
}
