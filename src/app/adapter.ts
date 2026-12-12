import type { DomainRejection, PlayerAction, PublicRunView, RunResult } from '../core/types';

/**
 * Boundary between the pure core and React (ADR-0007, ARCHITECTURE rule 1 and 9).
 *
 * - The adapter owns the opaque `RunState` and is the only module that calls
 *   the `EngineApi`. React components never import from `src/core/engine`.
 * - The UI receives immutable `PublicRunView` snapshots only, so private
 *   engine data cannot reach the DOM before an authorized reveal.
 * - Wall-clock timers (animation frames, intervals) live here or in the UI and
 *   translate into explicit `advance` actions; they never affect results.
 */
export interface GameAdapter {
  /** Current player-visible snapshot. Referentially stable until the next change. */
  getView(): PublicRunView;
  /** Submit a validated player command; returns a rejection or null. */
  dispatch(action: PlayerAction): DomainRejection | null;
  /** Subscribe to snapshot changes; returns an unsubscribe function. */
  subscribe(listener: (view: PublicRunView) => void): () => void;
  /** Finish the run and return the final, event-backed result. */
  finish(): RunResult;
}
