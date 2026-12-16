import type { DomainEvent } from './events';
import type { DomainRejection } from './errors';
import type { Fill } from './fill';
import type { Order, Side } from './order';
import type { Portfolio, Valuation } from './portfolio';
import type { ScenarioDefinition } from './scenario';
import type { CashMinor, EventSeq, OrderId, PriceTicks, Quantity, VirtualTimeMs } from './units';

/**
 * Run lifecycle (ENGINE_FORMAL_SPEC section 7). Only `running` accepts trading
 * and advances virtual time. `error` is terminal: an engine invariant failed,
 * the last consistent state is kept and no further command is accepted
 * (ADR-0008 addendum, TASK-1.8).
 */
export type RunStatus = 'created' | 'ready' | 'running' | 'paused' | 'finished' | 'error';

/**
 * Normalized player commands. `kind` values match the run-manifest action log
 * (specs/schemas/run-manifest-v1.schema.json).
 */
export type PlayerAction =
  | { readonly kind: 'place_limit'; readonly orderId: OrderId; readonly side: Side; readonly priceTicks: PriceTicks; readonly quantity: Quantity }
  | { readonly kind: 'place_market'; readonly orderId: OrderId; readonly side: Side; readonly quantity: Quantity }
  | { readonly kind: 'cancel'; readonly orderId: OrderId }
  | { readonly kind: 'advance'; readonly maxEvents: number };

/**
 * Opaque full engine state, including private data. It never leaves the
 * application adapter; the UI only ever receives `PublicRunView`.
 */
declare const runStateBrand: unique symbol;
export interface RunState {
  readonly [runStateBrand]: true;
}

export interface Transition {
  readonly state: RunState;
  /** New player-visible events only (projected as in `PublicRunView`). */
  readonly events: readonly DomainEvent[];
  readonly rejection: DomainRejection | null;
}

export interface BookLevel {
  readonly priceTicks: PriceTicks;
  readonly quantity: Quantity;
  readonly orderCount: number;
}

/**
 * Player-visible projection. It deliberately has no field for latent fair
 * value, informed-agent signals, other actors' private data or future tape.
 */
export interface PublicRunView {
  readonly status: RunStatus;
  readonly now: VirtualTimeMs;
  /**
   * Sequence of the last player-visible event. In the view, event sequences
   * (and fill/order sequence fields) are renumbered over visible events only,
   * so gaps cannot reveal how many hidden events happened.
   */
  readonly lastSeq: EventSeq;
  readonly scenarioId: string;
  readonly bids: readonly BookLevel[];
  readonly asks: readonly BookLevel[];
  readonly lastTradeTicks: PriceTicks | null;
  /**
   * Public price used to value inventory: midpoint of the other traders' best
   * prices, else the last trade, else the starting price. After the end it is
   * the final mark of the session.
   */
  readonly markTicks: PriceTicks;
  /** The player's open (resting) orders. */
  readonly myOrders: readonly Order[];
  /** The player's fills; the counterparty's actor and order ids are anonymized. */
  readonly myFills: readonly Fill[];
  readonly portfolio: Portfolio;
  /** Only events whose visibility allows the player. */
  readonly recentEvents: readonly DomainEvent[];
}

/** One logged player command (run-manifest `actionLog` item). */
export interface ActionRecord {
  /** Gap-free index from 0. */
  readonly seq: number;
  readonly virtualTimestamp: number;
  readonly kind: 'place_limit' | 'place_market' | 'cancel';
  /** Normalized fields plus `tapeCursor`: how many exogenous tape items had run. */
  readonly payload: Readonly<Record<string, string | number | null>>;
}

export interface RunResult {
  readonly scenarioId: string;
  readonly scenarioVersion: number;
  readonly engineVersion: string;
  readonly seed: string;
  readonly finalPortfolio: Portfolio;
  readonly valuation: Valuation;
  readonly totalFeesMinor: CashMinor;
  readonly fillCount: number;
  /** Virtual time at which the session ended (scenario end, or an early finish). */
  readonly endedAtMs: number;
  /** Exogenous tape items processed when the session ended (needed to replay an early finish). */
  readonly endTapeCursor: number;
  readonly actionLog: readonly ActionRecord[];
  /** SHA-256 hex digests of canonical serializations (REPLAY_PROTOCOL.md). */
  readonly initialStateDigest: string;
  readonly finalEventDigest: string;
  readonly finalResultDigest: string;
}

/**
 * The single authoritative engine API (implemented in TASK-1.8). Every function
 * is pure: same inputs produce the same outputs, with no I/O or wall clock.
 */
export interface EngineApi {
  readonly engineVersion: string;
  /** Validate and set up a run; the returned state is `ready`. */
  createRun(scenario: ScenarioDefinition, seed: string): RunState | DomainRejection;
  /** `ready` -> `running`; emits `run_started`. */
  start(state: RunState): Transition;
  /** `running` -> `paused`. Virtual time does not move while paused. */
  pause(state: RunState): Transition;
  /** `paused` -> `running`. */
  resume(state: RunState): Transition;
  /** `running` or `paused` -> `finished` at the current virtual time: marks, cancels resting orders, emits `run_finished`. */
  end(state: RunState): Transition;
  submitAction(state: RunState, action: PlayerAction): Transition;
  /** Process up to `maxEvents` exogenous tape items (1..10000). */
  advance(state: RunState, maxEvents: number): Transition;
  /** Process every tape item at or before `virtualMs`, then set the clock to it. */
  advanceUntil(state: RunState, virtualMs: number): Transition;
  finish(state: RunState): RunResult;
  getPlayerView(state: RunState): PublicRunView;
}
