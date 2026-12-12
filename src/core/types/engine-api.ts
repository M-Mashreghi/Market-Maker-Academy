import type { DomainEvent } from './events';
import type { DomainRejection } from './errors';
import type { Fill } from './fill';
import type { Order, Side } from './order';
import type { Portfolio, Valuation } from './portfolio';
import type { ScenarioDefinition } from './scenario';
import type { CashMinor, EventSeq, OrderId, PriceTicks, Quantity, VirtualTimeMs } from './units';

/** Run lifecycle (ENGINE_FORMAL_SPEC section 7). Only `running` accepts trading. */
export type RunStatus = 'created' | 'ready' | 'running' | 'paused' | 'finished';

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
  readonly lastSeq: EventSeq;
  readonly scenarioId: string;
  readonly bids: readonly BookLevel[];
  readonly asks: readonly BookLevel[];
  readonly lastTradeTicks: PriceTicks | null;
  readonly myOrders: readonly Order[];
  readonly myFills: readonly Fill[];
  readonly portfolio: Portfolio;
  /** Only events whose visibility allows the player. */
  readonly recentEvents: readonly DomainEvent[];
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
  /** SHA-256 hex digests of canonical serializations (REPLAY_PROTOCOL.md). */
  readonly finalEventDigest: string;
  readonly finalResultDigest: string;
}

/**
 * The single authoritative engine API (implemented in TASK-1.8). Every function
 * is pure: same inputs produce the same outputs, with no I/O or wall clock.
 */
export interface EngineApi {
  readonly engineVersion: string;
  createRun(scenario: ScenarioDefinition, seed: string): RunState | DomainRejection;
  submitAction(state: RunState, action: PlayerAction): Transition;
  advance(state: RunState, maxEvents: number): Transition;
  finish(state: RunState): RunResult;
  getPlayerView(state: RunState): PublicRunView;
}
