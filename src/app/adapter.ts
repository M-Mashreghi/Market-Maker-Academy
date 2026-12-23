import type { RunReveal } from '../core/sim';
import type { DomainEvent, DomainRejection, PlayerAction, PublicRunView, RunResult } from '../core/types';

/** Public market and account numbers right after one engine step (TASK-2.4). */
export interface MarketSample {
  /** Virtual time in milliseconds. Samples never go back in time. */
  readonly at: number;
  readonly bidTicks: number | null;
  readonly askTicks: number | null;
  readonly lastTradeTicks: number | null;
  /** The engine's public mark (`PublicRunView.markTicks`). */
  readonly markTicks: number;
  /** Price of a trade between other traders seen in this step (the public last price changed without a player fill). */
  readonly othersTradeTicks: number | null;
  readonly cashMinor: number;
  readonly position: number;
}

/** Everything React may render. The object is replaced, never mutated, once per command. */
export interface RunSnapshot {
  readonly view: PublicRunView;
  /** Every sample since the run opened, oldest first. */
  readonly samples: readonly MarketSample[];
  /** Every player-visible event since the run opened, oldest first (the view keeps only recent ones). */
  readonly events: readonly DomainEvent[];
  /** Simulated delay of every player command, in virtual ms (0: commands act at once). */
  readonly latencyMs: number;
  /** Commands on their way to the market, oldest first (TASK-4.5.2). */
  readonly pending: readonly PendingAction[];
  /** Commands that would have arrived after the session ended, so never reached the market. */
  readonly dropped: readonly PendingAction[];
  /** Delayed commands that reached the market, with the engine's answer, oldest first. */
  readonly delivered: readonly DeliveredAction[];
}

export interface DeliveredAction extends PendingAction {
  /** Null when the engine accepted the command at `dueAt`. */
  readonly rejection: DomainRejection | null;
}

/** A player command delayed by the scenario's simulated latency. */
export interface PendingAction {
  /** 1, 2, 3 ... in the order the player sent them. */
  readonly number: number;
  readonly action: PlayerAction;
  /** Virtual time when the player sent it. */
  readonly sentAt: number;
  /** Virtual time when it reaches the market: `sentAt + latencyMs`, never earlier. */
  readonly dueAt: number;
}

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
  /** Current player-visible view. Referentially stable until the next change. */
  getView(): PublicRunView;
  /** View plus full sample and event history. Referentially stable until the next change. */
  getSnapshot(): RunSnapshot;
  /**
   * Submit a player command; returns a rejection or null. With latency, a
   * command sent while the run is running is queued and reaches the engine at
   * `now + latencyMs`; the engine checks it then, so a rejection appears in the
   * event log at that time.
   */
  dispatch(action: PlayerAction): DomainRejection | null;
  /**
   * Move the market clock to `virtualMs`. The engine processes every event one
   * by one and each is sampled, but subscribers are told once, at the end.
   */
  advanceTo(virtualMs: number): DomainRejection | null;
  /** Stop the engine clock; orders are refused until `resume`. Never moves virtual time. */
  pause(): DomainRejection | null;
  resume(): DomainRejection | null;
  /** End the session now, at the current virtual time. */
  end(): DomainRejection | null;
  /** Subscribe to snapshot changes; returns an unsubscribe function. */
  subscribe(listener: (view: PublicRunView) => void): () => void;
  /** Finish the run and return the final, event-backed result. */
  finish(): RunResult;
  /**
   * Hidden information of a finished run (TASK-4.3.3), or null when the round
   * is still open or the scenario does not reveal anything.
   */
  reveal(): RunReveal | null;
}
