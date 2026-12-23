/**
 * Market simulation orchestrator (TASK-1.8): the single authoritative
 * implementation of `EngineApi`.
 *
 * - Exogenous tape: the fair-value/news path, agent wake times and the session
 *   end, all generated from the seed at `createRun` and never changed by the
 *   player. A cursor records how much of it has run.
 * - Endogenous effects: the order book, the ledger and the event log, which
 *   change only through orders (player or agent) passing validation, risk
 *   checks, matching and fill accounting, in that order.
 * - Every transition is atomic and pure: work happens on a scratch copy and is
 *   committed only when the whole step succeeded.
 * - The player sees only `getPlayerView` / transition events, which are
 *   projected: private events are dropped, sequences renumbered and
 *   counterparties anonymized.
 */
import { agentsFromScenario, decide, MAX_INTENTS_PER_WAKE, observeFor, wakeSchedule, type AgentIntent, type AgentSpec } from '../agents';
import { acceptOrder, DEFAULT_INSTRUMENT_RULES, validateOrderRequest } from '../domain/orders';
import { reject } from '../domain/result';
import { basisPoints, checkedMul, orderId as parseOrderId, priceTicks as parsePriceTicks, tickValueMinor as parseTickValue } from '../domain/units';
import { deriveStream, type PrngState } from '../engine/prng';
import { fairValueConfigFromScenario, generateFairValuePath, type MarketEvent, type NewsShock } from '../market/fairValue';
import { cancelOrder, checkBookInvariants, depth, EMPTY_BOOK, submitOrder, type OrderBook } from '../orderbook/book';
import { applyFill, createLedger, fillFromExecution, openAccount, reconcile, valueAccount, ZERO_FEES, type FeeSchedule, type Ledger } from '../portfolio/ledger';
import { cancelAllForActor, checkOrderRisk, exposureOf, riskPolicyFromScenario, withReservations, type RiskPolicy } from '../risk/risk';
import {
  LIMITS,
  DOMAIN_ERROR_MESSAGES,
  PLAYER_ACTOR_ID,
  type ActionRecord,
  type ActorId,
  type AgentType,
  type CashMinor,
  type DomainEvent,
  type DomainRejection,
  type EngineApi,
  type EventSeq,
  type Fill,
  type FillId,
  type Order,
  type OrderId,
  type PlayerAction,
  type Portfolio,
  type PriceTicks,
  type PublicRunView,
  type RunResult,
  type RunState,
  type RunStatus,
  type ScenarioDefinition,
  type TickValueMinor,
  type Transition,
  type Visibility,
  type VirtualTimeMs,
} from '../types';
import { digestOf } from './digest';
import { checkRunInvariants, formatDiagnostics } from './invariants';
import { SharedIdSet, SharedLog, type WorkingIdSet } from './sharedLog';

export const ENGINE_VERSION = '0.3.0';
export const MAX_ADVANCE_EVENTS = 10_000;
export const RECENT_EVENT_LIMIT = 50;
/** Agents start with this inventory and cash worth this many units at the initial mid. */
export const AGENT_START_INVENTORY = 1_000;
export const AGENT_CASH_UNITS = 2_000;
const MAX_AGENTS = 50;
const MAX_DURATION_SEC = 3_600;
/** Shown instead of another actor's id or order id in the player's fills. */
export const ANONYMOUS_COUNTERPARTY = 'market';

const PRIORITY_MARKET = 1;
const PRIORITY_AGENT = 5;
const PRIORITY_END = 15;

const PUBLIC: Visibility = Object.freeze({ scope: 'public' });
const PRIVATE: Visibility = Object.freeze({ scope: 'private' });
const PLAYER_ONLY: Visibility = Object.freeze({ scope: 'actor', actorId: PLAYER_ACTOR_ID });

export interface InvariantSnapshot {
  readonly now: number;
  readonly book: OrderBook;
  readonly ledger: Ledger;
  readonly playerPolicy: RiskPolicy;
  readonly agentPolicy: RiskPolicy;
  /** Full event log including this step (built on demand; it is O(events)). */
  readonly allEvents: () => readonly DomainEvent[];
}

/** Probe that checks every run invariant (book, ledger, double entry, event log). Use in tests and audits. */
export const strictInvariantProbe = (snap: InvariantSnapshot): readonly string[] =>
  formatDiagnostics(checkRunInvariants({ book: snap.book, ledger: snap.ledger, events: snap.allEvents(), playerPolicy: snap.playerPolicy, agentPolicy: snap.agentPolicy }));

export interface EngineOptions {
  /** Maker/taker fees; scenario v1 has no fee field, so the default is zero. */
  readonly fees?: FeeSchedule;
  /** Authored news shocks (the scenario v1 schema has no field for them yet). */
  readonly shocks?: readonly NewsShock[];
  /**
   * Checked after every committed transition; any problem moves the run to
   * `error`. Default: order-book invariants. Tests may add ledger reconciliation.
   */
  readonly invariantProbe?: (snapshot: InvariantSnapshot) => readonly string[];
}

type TapeItem =
  | { readonly kind: 'market'; readonly at: number; readonly event: MarketEvent }
  | { readonly kind: 'wake'; readonly at: number; readonly agentIndex: number }
  | { readonly kind: 'end'; readonly at: number };

interface RunConfig {
  readonly scenario: ScenarioDefinition;
  readonly seed: string;
  readonly fees: FeeSchedule;
  readonly shocks: readonly NewsShock[];
  readonly tickValue: TickValueMinor;
  readonly initialMidTicks: number;
  readonly durationMs: number;
  readonly playerPolicy: RiskPolicy;
  readonly agentPolicy: RiskPolicy;
  readonly agents: readonly AgentSpec[];
  readonly fairValuePath: readonly MarketEvent[];
  readonly tape: readonly TapeItem[];
  readonly initialStateDigest: string;
  readonly probe: (snapshot: InvariantSnapshot) => readonly string[];
}

interface Internal {
  readonly config: RunConfig;
  readonly status: RunStatus;
  readonly now: number;
  readonly cursor: number;
  readonly nextSeq: number;
  readonly book: OrderBook;
  readonly ledger: Ledger;
  readonly agentRng: readonly PrngState[];
  readonly agentOrderCounter: number;
  readonly fillCounter: number;
  readonly lastTradeTicks: number | null;
  readonly lastTradeQuotedAt: number;
  readonly usedOrderIds: SharedIdSet;
  /** Every event, private ones included; shared with earlier states (sharedLog.ts). */
  readonly events: SharedLog<DomainEvent>;
  readonly actionLog: readonly ActionRecord[];
  readonly fault: string | null;
  /** The player's projection so far, extended by each step's new events only, so a view never rescans the run. */
  readonly visible: SharedLog<DomainEvent>;
  readonly playerFills: SharedLog<Fill>;
  /** Player order id -> view sequence of its acceptance. */
  readonly playerOrderSeq: ReadonlyMap<string, EventSeq>;
}

/** Scratch copy for one transition; discarded unless the whole step succeeds. */
interface Work {
  status: RunStatus;
  now: number;
  cursor: number;
  nextSeq: number;
  book: OrderBook;
  ledger: Ledger;
  agentRng: PrngState[];
  agentOrderCounter: number;
  fillCounter: number;
  lastTradeTicks: number | null;
  lastTradeQuotedAt: number;
  used: WorkingIdSet;
  newEvents: DomainEvent[];
  newActions: ActionRecord[];
}

/** Thrown only for broken engine invariants (never for player input); caught at the API boundary. */
class EngineFault extends Error {}

const toState = (s: Internal) => s as unknown as RunState;
const fromState = (s: RunState) => s as unknown as Internal;

// ---------------------------------------------------------------------------
// Setup

function buildTape(config: Omit<RunConfig, 'tape' | 'initialStateDigest' | 'probe'>): readonly TapeItem[] {
  const keyed: { at: number; priority: number; order: number; item: TapeItem }[] = [];
  config.fairValuePath.forEach((event, order) => keyed.push({ at: event.at, priority: PRIORITY_MARKET, order, item: Object.freeze({ kind: 'market', at: event.at, event }) }));
  config.agents.forEach((agent, agentIndex) => {
    const stream = deriveStream(config.seed, `agent/${agent.id}/wake`);
    if (!stream.ok) throw new EngineFault('agent wake stream');
    for (const at of wakeSchedule(agent, stream.value, config.durationMs)) keyed.push({ at, priority: PRIORITY_AGENT, order: agentIndex, item: Object.freeze({ kind: 'wake', at, agentIndex }) });
  });
  keyed.push({ at: config.durationMs, priority: PRIORITY_END, order: 0, item: Object.freeze({ kind: 'end', at: config.durationMs }) });
  keyed.sort((a, b) => a.at - b.at || a.priority - b.priority || a.order - b.order);
  return Object.freeze(keyed.map((k) => k.item));
}

function validScenarioShape(s: ScenarioDefinition): boolean {
  const isInt = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max;
  if (typeof s !== 'object' || s === null || s.schemaVersion !== 1) return false;
  if (typeof s.id !== 'string' || !/^S[0-9]{2}$/.test(s.id) || !isInt(s.version, 1, 1_000_000)) return false;
  if (!isInt(s.durationVirtualSec, 1, MAX_DURATION_SEC)) return false;
  if (!isInt(s.portfolio?.maxAbsInventory, 0, LIMITS.maxQuantity) || typeof s.portfolio.shortAllowed !== 'boolean') return false;
  if (!isInt(s.portfolio.initialInventory, -LIMITS.maxQuantity, LIMITS.maxQuantity)) return false;
  if (!isInt(s.eventModel?.activityPerMinute, 1, 6_000) || !isInt(s.eventModel.volatilityTicks, 0, 10_000)) return false;
  const regimes = s.eventModel.regimes;
  if (regimes !== undefined) {
    if (!Array.isArray(regimes) || regimes.length < 1 || regimes.length > 6) return false;
    if (regimes[0]?.fromMs !== 0 || regimes[0].volatilityTicks !== s.eventModel.volatilityTicks) return false;
    if (!regimes.every((r) => isInt(r?.fromMs, 0, s.durationVirtualSec * 1_000 - 1) && isInt(r.volatilityTicks, 0, 10_000))) return false;
  }
  if (!Array.isArray(s.agents)) return false;
  let total = 0;
  for (const group of s.agents) {
    if (!['noise_taker', 'uninformed_maker', 'informed_trader', 'inventory_maker'].includes(group?.type) || !isInt(group.count, 0, MAX_AGENTS)) return false;
    if (group.halfSpreadTicks !== undefined && (!isInt(group.halfSpreadTicks, 1, 50) || !group.type.endsWith('_maker'))) return false;
    if (group.maxOrderQuantity !== undefined && !isInt(group.maxOrderQuantity, 1, 20)) return false;
    total += group.count;
  }
  return total <= MAX_AGENTS;
}

function createRunInternal(scenario: ScenarioDefinition, seed: string, options: EngineOptions): Internal | DomainRejection {
  const invalid = { rejection: rejection('INVALID_SCENARIO') };
  if (typeof seed !== 'string' || seed.length < 1 || seed.length > LIMITS.maxSeedLength) return rejection('INVALID_SEED');
  if (!validScenarioShape(scenario)) return invalid.rejection;
  const tv = parseTickValue(scenario.asset?.tickValueMinor);
  const mid = parsePriceTicks(scenario.asset?.initialMidTicks);
  if (!tv.ok || !mid.ok) return invalid.rejection;
  const fees = options.fees ?? ZERO_FEES;
  if (!basisPoints(fees.makerBps).ok || !basisPoints(fees.takerBps).ok) return invalid.rejection;
  const shocks = options.shocks ?? [];
  const fv = fairValueConfigFromScenario(scenario, shocks);
  if (!fv.ok) return invalid.rejection;
  const fvStream = deriveStream(seed, 'fair-value');
  if (!fvStream.ok) return fvStream.rejection;

  let ledger = createLedger(tv.value);
  const opened = openAccount(ledger, PLAYER_ACTOR_ID, scenario.portfolio.initialCashMinor, scenario.portfolio.initialInventory, mid.value);
  if (!opened.ok) return invalid.rejection;
  ledger = opened.value;
  const agents = agentsFromScenario(scenario);
  const unitMinor = checkedMul(mid.value, tv.value);
  const agentCash = unitMinor.ok ? checkedMul(unitMinor.value, AGENT_CASH_UNITS) : unitMinor;
  if (!agentCash.ok || agentCash.value > LIMITS.maxAbsCashMinor) return invalid.rejection;
  const agentRng: PrngState[] = [];
  for (const agent of agents) {
    const a = openAccount(ledger, agent.id as ActorId, agentCash.value, AGENT_START_INVENTORY, mid.value);
    if (!a.ok) return invalid.rejection;
    ledger = a.value;
    const rng = deriveStream(seed, `agent/${agent.id}/decide`);
    if (!rng.ok) return rng.rejection;
    agentRng.push(rng.value);
  }

  const base = {
    scenario,
    seed,
    fees,
    shocks,
    tickValue: tv.value,
    initialMidTicks: mid.value,
    durationMs: scenario.durationVirtualSec * 1_000,
    playerPolicy: riskPolicyFromScenario(scenario, fees),
    agentPolicy: Object.freeze({ maxAbsInventory: LIMITS.maxQuantity, shortAllowed: false, fees, tickValueMinor: tv.value }),
    agents,
    fairValuePath: generateFairValuePath(fv.value, fvStream.value),
  };
  const config: RunConfig = Object.freeze({
    ...base,
    tape: buildTape(base),
    initialStateDigest: digestOf({ engineVersion: ENGINE_VERSION, scenario, seed, fees, shocks }),
    probe: options.invariantProbe ?? ((snap: InvariantSnapshot) => checkBookInvariants(snap.book)),
  });
  return Object.freeze({
    config,
    status: 'ready' as RunStatus,
    now: 0,
    cursor: 0,
    nextSeq: 0,
    book: EMPTY_BOOK,
    ledger,
    agentRng: Object.freeze(agentRng),
    agentOrderCounter: 0,
    fillCounter: 0,
    lastTradeTicks: null,
    lastTradeQuotedAt: 0,
    usedOrderIds: SharedIdSet.empty(),
    events: SharedLog.empty<DomainEvent>(),
    actionLog: Object.freeze([]),
    fault: null,
    visible: SharedLog.empty<DomainEvent>(),
    playerFills: SharedLog.empty<Fill>(),
    playerOrderSeq: new Map<string, EventSeq>(),
  });
}

// ---------------------------------------------------------------------------
// Transition machinery

function begin(s: Internal): Work {
  return {
    status: s.status,
    now: s.now,
    cursor: s.cursor,
    nextSeq: s.nextSeq,
    book: s.book,
    ledger: s.ledger,
    agentRng: [...s.agentRng],
    agentOrderCounter: s.agentOrderCounter,
    fillCounter: s.fillCounter,
    lastTradeTicks: s.lastTradeTicks,
    lastTradeQuotedAt: s.lastTradeQuotedAt,
    used: s.usedOrderIds.fork(),
    newEvents: [],
    newActions: [],
  };
}

function commit(s: Internal, w: Work, rejection: DomainRejection | null): Transition {
  const problems = s.config.probe({ now: w.now, book: w.book, ledger: w.ledger, playerPolicy: s.config.playerPolicy, agentPolicy: s.config.agentPolicy, allEvents: () => [...s.events, ...w.newEvents] });
  // (The probe reads the whole log only when a test installs a full invariant check.)
  if (problems.length > 0) return faulted(s, problems.join('; '));
  const fresh = projectPlayerEvents(w.newEvents, s.visible.length, s.playerFills.length);
  let playerOrderSeq = s.playerOrderSeq;
  if (fresh.orderSeq.size > 0) {
    const merged = new Map(s.playerOrderSeq);
    for (const [id, seq] of fresh.orderSeq) merged.set(id, seq);
    playerOrderSeq = merged;
  }
  const next: Internal = Object.freeze({
    config: s.config,
    status: w.status,
    now: w.now,
    cursor: w.cursor,
    nextSeq: w.nextSeq,
    book: w.book,
    ledger: w.ledger,
    agentRng: Object.freeze(w.agentRng),
    agentOrderCounter: w.agentOrderCounter,
    fillCounter: w.fillCounter,
    lastTradeTicks: w.lastTradeTicks,
    lastTradeQuotedAt: w.lastTradeQuotedAt,
    usedOrderIds: w.used.freeze(),
    events: s.events.append(w.newEvents),
    actionLog: w.newActions.length === 0 ? s.actionLog : Object.freeze([...s.actionLog, ...w.newActions]),
    fault: null,
    visible: s.visible.append(fresh.events),
    playerFills: s.playerFills.append(fresh.fills),
    playerOrderSeq,
  });
  return Object.freeze({ state: toState(next), events: Object.freeze(fresh.events), rejection });
}

function faulted(s: Internal, fault: string): Transition {
  return Object.freeze({ state: toState(Object.freeze({ ...s, status: 'error' as RunStatus, fault })), events: Object.freeze([]), rejection: null });
}

function unchanged(s: Internal, rejection: DomainRejection | null): Transition {
  return Object.freeze({ state: toState(s), events: Object.freeze([]), rejection });
}

function rejection(code: Parameters<typeof reject>[0]): DomainRejection {
  const r = reject(code);
  if (r.ok) throw new EngineFault('unreachable');
  return r.rejection;
}

/** Run `step` on a scratch copy; engine faults move the run to `error`. */
function guarded(s: Internal, step: (w: Work) => DomainRejection | null): Transition {
  const w = begin(s);
  try {
    const r = step(w);
    return commit(s, w, r);
  } catch (error) {
    if (error instanceof EngineFault) return faulted(s, error.message);
    throw error;
  }
}

type EventBody = DomainEvent extends infer E ? (E extends DomainEvent ? Omit<E, 'seq' | 'at' | 'visibility'> : never) : never;

function emit(w: Work, body: EventBody, visibility: Visibility): EventSeq {
  const seq = w.nextSeq as EventSeq;
  w.nextSeq += 1;
  w.newEvents.push(Object.freeze({ ...body, seq, at: w.now as VirtualTimeMs, visibility } as DomainEvent));
  return seq;
}

const visibilityFor = (actor: ActorId): Visibility => (actor === PLAYER_ACTOR_ID ? PLAYER_ONLY : PRIVATE);

function rejectOrder(w: Work, actor: ActorId, r: DomainRejection): DomainRejection {
  emit(w, { type: 'order_rejected', actorId: actor, rejection: r }, visibilityFor(actor));
  return r;
}

/** Validate, risk-check, match and account one order. All-or-nothing. */
function placeOrder(w: Work, config: RunConfig, actor: ActorId, raw: Record<string, unknown>, policy: RiskPolicy): DomainRejection | null {
  const spec = validateOrderRequest(DEFAULT_INSTRUMENT_RULES, { ...raw, actorId: actor });
  if (!spec.ok) return rejectOrder(w, actor, spec.rejection);
  if (w.used.has(spec.value.id)) return rejectOrder(w, actor, rejection('DUPLICATE_ORDER_ID'));
  const account = w.ledger.accounts[actor];
  if (account === undefined) throw new EngineFault(`no account for ${actor}`);
  const exposure = exposureOf(w.book, actor, policy);
  if (!exposure.ok) return rejectOrder(w, actor, exposure.rejection);
  const risk = checkOrderRisk(account.portfolio, exposure.value, w.book, actor, spec.value, policy);
  if (!risk.ok) return rejectOrder(w, actor, risk.rejection);

  const arrivalSeq = w.nextSeq as EventSeq;
  const order = acceptOrder(spec.value, arrivalSeq, w.now as VirtualTimeMs);
  const out = submitOrder(w.book, order);
  if (!out.ok) return rejectOrder(w, actor, out.rejection);
  // Account every fill on a trial ledger first, so an overflow rejects the whole order.
  let ledger = w.ledger;
  let fillCounter = w.fillCounter;
  const fills: Fill[] = [];
  for (const [i, execution] of out.value.executions.entries()) {
    fillCounter += 1;
    const fill = fillFromExecution(execution, `F${fillCounter}` as FillId, (arrivalSeq + 1 + i) as EventSeq, w.now as VirtualTimeMs, config.fees, config.tickValue);
    if (!fill.ok) return rejectOrder(w, actor, fill.rejection);
    const applied = applyFill(ledger, fill.value);
    if (!applied.ok) return rejectOrder(w, actor, applied.rejection);
    ledger = applied.value;
    fills.push(fill.value);
  }

  w.used.add(spec.value.id);
  const acceptedSeq = emit(w, { type: 'order_accepted', order }, visibilityFor(actor));
  if (acceptedSeq !== arrivalSeq) throw new EngineFault('sequence drift');
  for (const fill of fills) {
    const vis = fill.makerActorId === PLAYER_ACTOR_ID || fill.takerActorId === PLAYER_ACTOR_ID ? PLAYER_ONLY : PRIVATE;
    if (emit(w, { type: 'fill', fill }, vis) !== fill.seq) throw new EngineFault('fill sequence drift');
    w.lastTradeTicks = fill.priceTicks;
  }
  const lastMaker = out.value.executions.at(-1)?.makerOrderId;
  // Read from the book before the trade: a fully filled quote is gone afterwards.
  if (lastMaker !== undefined) w.lastTradeQuotedAt = [...w.book.bids, ...w.book.asks].flatMap((l) => l.orders).find((o) => o.id === lastMaker)?.acceptedAt ?? w.now;
  if (out.value.expiredQuantity > 0) emit(w, { type: 'order_expired', orderId: order.id, unfilled: out.value.expiredQuantity }, visibilityFor(actor));
  w.book = out.value.book;
  w.ledger = ledger;
  w.fillCounter = fillCounter;
  return null;
}

function cancel(w: Work, actor: ActorId, rawId: unknown): DomainRejection | null {
  const id = parseOrderId(rawId);
  if (!id.ok) return rejectOrder(w, actor, id.rejection);
  const r = cancelOrder(w.book, id.value, actor);
  if (!r.ok) {
    // Never confirm to the player that another actor's order id exists.
    const code = r.rejection.code === 'NOT_ORDER_OWNER' && actor === PLAYER_ACTOR_ID ? rejection('UNKNOWN_ORDER') : r.rejection;
    return rejectOrder(w, actor, code);
  }
  w.book = r.value.book;
  emit(w, { type: 'order_canceled', orderId: id.value, actorId: actor }, visibilityFor(actor));
  return null;
}

function nextAgentOrderId(w: Work, agentId: string): string {
  let id: string;
  do {
    w.agentOrderCounter += 1;
    id = `${agentId}:${w.agentOrderCounter}`;
  } while (w.used.has(id));
  return id;
}

function wakeAgent(w: Work, config: RunConfig, agentIndex: number): void {
  const agent = config.agents[agentIndex];
  const rng = w.agentRng[agentIndex];
  if (agent === undefined || rng === undefined) throw new EngineFault('unknown agent');
  const actor = agent.id as ActorId;
  const account = w.ledger.accounts[actor];
  const exposure = exposureOf(w.book, actor, config.agentPolicy);
  if (account === undefined || !exposure.ok) throw new EngineFault(`agent ${agent.id} state`);
  const obs = observeFor(agent, {
    now: w.now,
    book: w.book,
    account,
    reservedCashMinor: exposure.value.reservedCashMinor,
    lastTradeTicks: w.lastTradeTicks,
    lastTradeQuotedAt: w.lastTradeQuotedAt,
    referenceTicks: config.initialMidTicks,
    targetPosition: AGENT_START_INVENTORY,
    fairValuePath: config.fairValuePath,
  });
  const decision = decide(agent, obs, rng);
  w.agentRng[agentIndex] = decision.rng;
  for (const intent of decision.intents.slice(0, MAX_INTENTS_PER_WAKE) as readonly AgentIntent[]) {
    if (intent.kind === 'cancel') cancel(w, actor, intent.orderId);
    else placeOrder(w, config, actor, { ...intent, id: nextAgentOrderId(w, agent.id) }, config.agentPolicy);
  }
}

/**
 * Public mark: midpoint of the other traders' best prices (rounded down), else
 * the last trade, else the initial mid. The player's own resting orders never
 * count: a far-away quote must not change what the player's inventory is worth.
 */
function markOfBook(book: OrderBook, lastTradeTicks: number | null, config: RunConfig): PriceTicks {
  const best = (levels: OrderBook['bids']) => levels.find((l) => l.orders.some((o) => o.actorId !== PLAYER_ACTOR_ID))?.priceTicks;
  const bid = best(book.bids);
  const ask = best(book.asks);
  if (bid !== undefined && ask !== undefined) return Math.floor((bid + ask) / 2) as PriceTicks;
  return (lastTradeTicks ?? config.initialMidTicks) as PriceTicks;
}

/** Session end: mark first, then cancel every resting order (releasing reservations). No liquidation trades. */
function endSession(w: Work, config: RunConfig): void {
  const mark = markOfBook(w.book, w.lastTradeTicks, config);
  for (const actor of [PLAYER_ACTOR_ID, ...config.agents.map((a) => a.id as ActorId)]) {
    const r = cancelAllForActor(w.book, actor);
    w.book = r.book;
    for (const order of r.canceled) emit(w, { type: 'order_canceled', orderId: order.id, actorId: actor }, visibilityFor(actor));
  }
  emit(w, { type: 'run_finished', markTicks: mark }, PUBLIC);
  w.status = 'finished';
}

function processTapeItem(w: Work, config: RunConfig, item: TapeItem): void {
  w.now = Math.max(w.now, item.at);
  switch (item.kind) {
    case 'market': {
      const e = item.event;
      if (e.type === 'fair_value_update') emit(w, { type: 'fair_value_update', fairValueTicks: e.fairValueTicks }, e.visibility);
      else emit(w, { type: 'news', headline: e.headline }, e.visibility);
      return;
    }
    case 'wake':
      wakeAgent(w, config, item.agentIndex);
      return;
    case 'end':
      endSession(w, config);
      return;
  }
}

function runTape(w: Work, config: RunConfig, maxItems: number, until: number | null): void {
  let processed = 0;
  while (w.status === 'running' && processed < maxItems) {
    const item = config.tape[w.cursor];
    if (item === undefined || (until !== null && item.at > until)) break;
    w.cursor += 1;
    processed += 1;
    processTapeItem(w, config, item);
  }
  if (until !== null && w.status === 'running') w.now = Math.max(w.now, Math.min(until, config.durationMs));
}

// ---------------------------------------------------------------------------
// Player projection

function isPlayerVisible(v: Visibility): boolean {
  return v.scope === 'public' || (v.scope === 'actor' && v.actorId === PLAYER_ACTOR_ID);
}

interface Projection {
  readonly events: readonly DomainEvent[];
  readonly fills: readonly Fill[];
  /** Player order id -> view sequence of its acceptance. */
  readonly orderSeq: ReadonlyMap<string, EventSeq>;
}

function anonymizeFill(fill: Fill, viewSeq: EventSeq, ordinal: number): Fill {
  const playerIsMaker = fill.makerActorId === PLAYER_ACTOR_ID;
  return Object.freeze({
    ...fill,
    id: `fill-${ordinal}` as FillId,
    seq: viewSeq,
    makerActorId: playerIsMaker ? fill.makerActorId : (ANONYMOUS_COUNTERPARTY as ActorId),
    makerOrderId: playerIsMaker ? fill.makerOrderId : (ANONYMOUS_COUNTERPARTY as OrderId),
    takerActorId: playerIsMaker ? (ANONYMOUS_COUNTERPARTY as ActorId) : fill.takerActorId,
    takerOrderId: playerIsMaker ? (ANONYMOUS_COUNTERPARTY as OrderId) : fill.takerOrderId,
  });
}

/** Project `all` for the player; `visibleBase` / `fillBase` continue the numbering of earlier events. */
function projectPlayerEvents(all: readonly DomainEvent[], visibleBase = 0, fillBase = 0): Projection {
  const events: DomainEvent[] = [];
  const fills: Fill[] = [];
  const orderSeq = new Map<string, EventSeq>();
  for (const e of all) {
    if (!isPlayerVisible(e.visibility)) continue;
    const seq = (visibleBase + events.length) as EventSeq;
    if (e.type === 'fill') {
      const fill = anonymizeFill(e.fill, seq, fillBase + fills.length + 1);
      fills.push(fill);
      events.push(Object.freeze({ ...e, seq, fill }));
    } else if (e.type === 'order_accepted') {
      orderSeq.set(e.order.id, seq);
      events.push(Object.freeze({ ...e, seq, order: Object.freeze({ ...e.order, arrivalSeq: seq }) }));
    } else {
      events.push(Object.freeze({ ...e, seq }));
    }
  }
  return { events, fills, orderSeq };
}

function playerView(s: Internal): PublicRunView {
  const account = s.ledger.accounts[PLAYER_ACTOR_ID];
  const exposure = exposureOf(s.book, PLAYER_ACTOR_ID, s.config.playerPolicy);
  if (account === undefined || !exposure.ok) throw new Error('getPlayerView: player account missing.');
  const myOrders: Order[] = [...s.book.bids, ...s.book.asks]
    .flatMap((level) => level.orders)
    .filter((o) => o.actorId === PLAYER_ACTOR_ID)
    .map((o) => Object.freeze({ ...o, arrivalSeq: s.playerOrderSeq.get(o.id) ?? (0 as EventSeq) }));
  const end = s.events.last();
  const levels = (side: 'buy' | 'sell') => Object.freeze(depth(s.book, side, 10).map((l) => Object.freeze({ priceTicks: l.priceTicks, quantity: l.quantity as never, orderCount: l.orderCount })));
  return Object.freeze({
    status: s.status,
    now: s.now as VirtualTimeMs,
    lastSeq: Math.max(0, s.visible.length - 1) as EventSeq,
    scenarioId: s.config.scenario.id,
    bids: levels('buy'),
    asks: levels('sell'),
    lastTradeTicks: s.lastTradeTicks as PriceTicks | null,
    markTicks: end?.type === 'run_finished' ? end.markTicks : markOfBook(s.book, s.lastTradeTicks, s.config),
    myOrders: Object.freeze(myOrders),
    myFills: s.playerFills.slice(),
    portfolio: withReservations(account.portfolio, exposure.value),
    recentEvents: s.visible.tail(RECENT_EVENT_LIMIT),
  });
}

// ---------------------------------------------------------------------------
// Player actions

/** Keep only JSON-safe scalars so a garbage action can still be logged and replayed. */
function scalar(v: unknown): string | number | null {
  if (typeof v === 'string' && v.length <= 64) return v;
  // Finite numbers are kept exactly (including invalid ones such as 1.5) so a
  // replay of a rejected action reproduces the identical rejection.
  if (typeof v === 'number' && Number.isFinite(v)) return Object.is(v, -0) ? 0 : v;
  return null;
}

function logAction(s: Internal, w: Work, action: Exclude<PlayerAction, { kind: 'advance' }>): void {
  const raw = action as unknown as Record<string, unknown>;
  const payload: Record<string, string | number | null> = { tapeCursor: w.cursor, orderId: scalar(raw.orderId) };
  if (action.kind !== 'cancel') {
    payload.side = scalar(raw.side);
    payload.quantity = scalar(raw.quantity);
    if (action.kind === 'place_limit') payload.priceTicks = scalar(raw.priceTicks);
  }
  w.newActions.push(Object.freeze({ seq: s.actionLog.length + w.newActions.length, virtualTimestamp: w.now, kind: action.kind, payload: Object.freeze(payload) }));
}

function submitActionInternal(s: Internal, action: PlayerAction): Transition {
  if (typeof action !== 'object' || action === null) return unchanged(s, rejection('INVALID_ORDER_KIND'));
  if (action.kind === 'advance') return advanceInternal(s, action.maxEvents, null);
  if (action.kind !== 'place_limit' && action.kind !== 'place_market' && action.kind !== 'cancel') return unchanged(s, rejection('INVALID_ORDER_KIND'));
  if (s.status !== 'running') return unchanged(s, rejection('RUN_NOT_RUNNING'));
  return guarded(s, (w) => {
    logAction(s, w, action);
    if (action.kind === 'cancel') return cancel(w, PLAYER_ACTOR_ID, action.orderId);
    const raw: Record<string, unknown> = { kind: action.kind === 'place_limit' ? 'limit' : 'market', id: action.orderId, side: action.side, quantity: action.quantity };
    if (action.kind === 'place_limit') raw.priceTicks = action.priceTicks;
    return placeOrder(w, s.config, PLAYER_ACTOR_ID, raw, s.config.playerPolicy);
  });
}

function advanceInternal(s: Internal, maxEvents: number | null, until: number | null): Transition {
  if (s.status !== 'running') return unchanged(s, rejection('RUN_NOT_RUNNING'));
  if (maxEvents !== null && (!Number.isSafeInteger(maxEvents) || maxEvents < 1 || maxEvents > MAX_ADVANCE_EVENTS)) return unchanged(s, rejection('INVALID_STEP'));
  if (until !== null && (!Number.isSafeInteger(until) || until < s.now)) return unchanged(s, rejection('INVALID_STEP'));
  return guarded(s, (w) => {
    runTape(w, s.config, maxEvents ?? Number.POSITIVE_INFINITY, until);
    return null;
  });
}

function phaseChange(s: Internal, from: RunStatus, to: RunStatus, emitStart: boolean): Transition {
  if (s.status !== from) return unchanged(s, rejection('INVALID_PHASE'));
  return guarded(s, (w) => {
    w.status = to;
    if (emitStart) emit(w, { type: 'run_started', scenarioId: s.config.scenario.id, scenarioVersion: s.config.scenario.version }, PUBLIC);
    return null;
  });
}

function endInternal(s: Internal): Transition {
  if (s.status !== 'running' && s.status !== 'paused') return unchanged(s, rejection('INVALID_PHASE'));
  return guarded(s, (w) => {
    endSession(w, s.config);
    return null;
  });
}

// ---------------------------------------------------------------------------
// Result

function finishInternal(s: Internal): RunResult {
  if (s.status === 'error') throw new Error(`finish: the run is in the error state (${s.fault ?? 'unknown fault'}).`);
  const w = begin(s);
  if (w.status === 'ready' || w.status === 'created') {
    w.status = 'running';
    emit(w, { type: 'run_started', scenarioId: s.config.scenario.id, scenarioVersion: s.config.scenario.version }, PUBLIC);
  }
  if (w.status !== 'finished') endSession(w, s.config);
  const events = [...s.events, ...w.newEvents];
  const problems = reconcile(w.ledger);
  if (problems.length > 0) throw new Error(`finish: ledger does not reconcile: ${problems.join('; ')}`);
  const end = events[events.length - 1];
  if (end?.type !== 'run_finished') throw new Error('finish: missing run_finished event.');
  const valuation = valueAccount(w.ledger, PLAYER_ACTOR_ID, end.markTicks);
  const account = w.ledger.accounts[PLAYER_ACTOR_ID];
  if (!valuation.ok || account === undefined) throw new Error('finish: player valuation failed.');
  const fillCount = events.filter((e) => e.type === 'fill' && (e.fill.makerActorId === PLAYER_ACTOR_ID || e.fill.takerActorId === PLAYER_ACTOR_ID)).length;
  const body = {
    scenarioId: s.config.scenario.id,
    scenarioVersion: s.config.scenario.version,
    engineVersion: ENGINE_VERSION,
    seed: s.config.seed,
    finalPortfolio: withReservations(account.portfolio, { reservedCashMinor: 0, reservedPosition: 0, restingBuyQuantity: 0, restingSellQuantity: 0 }),
    valuation: Object.freeze({ markTicks: valuation.value.markTicks, equityMinor: valuation.value.equityMinor, pnlMinor: valuation.value.pnlMinor }),
    totalFeesMinor: account.portfolio.feesPaidMinor as CashMinor,
    fillCount,
    endedAtMs: w.now,
    endTapeCursor: w.cursor,
    actionLog: s.actionLog,
    initialStateDigest: s.config.initialStateDigest,
    finalEventDigest: digestOf(events),
  };
  return Object.freeze({ ...body, finalResultDigest: digestOf(body) });
}

// ---------------------------------------------------------------------------
// Replay

/**
 * Run the tape up to exactly `cursor` items and set the clock to `at`, as the
 * live run did before an action. Returns null when the position is impossible
 * (behind the current one, past the end, or later than the next tape item).
 */
function seek(s: Internal, cursor: number, at: number): Internal | null {
  if (!Number.isSafeInteger(cursor) || !Number.isSafeInteger(at) || cursor < s.cursor || cursor > s.config.tape.length) return null;
  if (s.status !== 'running') return s.status === 'finished' && cursor === s.cursor && at === s.now ? s : null;
  const w = begin(s);
  try {
    runTape(w, s.config, cursor - w.cursor, null);
  } catch (error) {
    if (error instanceof EngineFault) return null;
    throw error;
  }
  if (w.cursor !== cursor) return null;
  if (w.status === 'running') {
    const next = s.config.tape[cursor];
    if (at < w.now || at > s.config.durationMs || (next !== undefined && next.at < at)) return null;
    w.now = at;
  } else if (at !== w.now) {
    return null;
  }
  const next = fromState(commit(s, w, null).state);
  return next.status === 'error' ? null : next;
}

function actionFromRecord(record: ActionRecord): PlayerAction | null {
  const p = record.payload;
  switch (record.kind) {
    case 'cancel':
      return { kind: 'cancel', orderId: p.orderId } as unknown as PlayerAction;
    case 'place_market':
      return { kind: 'place_market', orderId: p.orderId, side: p.side, quantity: p.quantity } as unknown as PlayerAction;
    case 'place_limit':
      return { kind: 'place_limit', orderId: p.orderId, side: p.side, priceTicks: p.priceTicks, quantity: p.quantity } as unknown as PlayerAction;
    default:
      return null;
  }
}

/** What a run manifest needs to reproduce a run (REPLAY_PROTOCOL.md). */
export interface ReplayInput {
  readonly scenario: ScenarioDefinition;
  readonly seed: string;
  readonly engineVersion: string;
  readonly actionLog: readonly ActionRecord[];
  readonly endedAtMs: number;
  readonly endTapeCursor: number;
}

/**
 * Recompute a run from its scenario, seed and action log with the same engine
 * options. Compare the returned digests with the recorded ones. A different
 * engine version is VERSION_MISMATCH; a log that cannot have come from a real
 * run is CORRUPTED_REPLAY.
 */
export function replayRun(input: ReplayInput, options: EngineOptions = {}): RunResult | DomainRejection {
  if (input.engineVersion !== ENGINE_VERSION) return rejection('VERSION_MISMATCH');
  const corrupted = rejection('CORRUPTED_REPLAY');
  if (!Array.isArray(input.actionLog) || input.actionLog.length > LIMITS.maxActionLogLength) return corrupted;
  let created: Internal | DomainRejection;
  try {
    created = createRunInternal(input.scenario, input.seed, options);
  } catch (error) {
    if (error instanceof EngineFault) return rejection('INVALID_SCENARIO');
    throw error;
  }
  if ('code' in created) return created;
  let s = fromState(phaseChange(created, 'ready', 'running', true).state);
  for (const [i, record] of input.actionLog.entries()) {
    if (typeof record !== 'object' || record === null || record.seq !== i || typeof record.payload !== 'object' || record.payload === null) return corrupted;
    const cursor = record.payload.tapeCursor;
    if (typeof cursor !== 'number') return corrupted;
    const positioned = seek(s, cursor, record.virtualTimestamp);
    const action = actionFromRecord(record);
    if (positioned === null || positioned.status !== 'running' || action === null) return corrupted;
    s = fromState(submitActionInternal(positioned, action).state);
    if (s.status === 'error') return corrupted;
  }
  const end = seek(s, input.endTapeCursor, input.endedAtMs);
  return end === null ? corrupted : finishInternal(end);
}

/** What the player could see at one moment of a replay (TASK-6.1.2). Public information only. */
export interface ReplayFrame {
  readonly atMs: number;
  readonly status: RunStatus;
  /** Index of the action applied at this frame, or null for a time step. */
  readonly actionIndex: number | null;
  readonly bids: PublicRunView['bids'];
  readonly asks: PublicRunView['asks'];
  readonly lastTradeTicks: PriceTicks | null;
  readonly markTicks: PriceTicks;
  readonly portfolio: Portfolio;
  readonly myOrders: readonly Order[];
  /** Player fills so far. */
  readonly fillCount: number;
  /** Player-visible events so far: a prefix of the timeline's `events`. */
  readonly eventCount: number;
}

export interface ReplayTimeline {
  readonly result: RunResult;
  /** Frames in time order: the start, every `stepMs` of virtual time, every action, and the end. */
  readonly frames: readonly ReplayFrame[];
  /** Every player-visible event of the run, numbered as in the player view. */
  readonly events: readonly DomainEvent[];
  /** The player view at the end, exactly as the live run showed it. */
  readonly finalView: PublicRunView;
  /** The post-run reveal when the scenario allows one (same as `revealRun`), else null. */
  readonly reveal: RunReveal | null;
}

/** At most this many time-step frames, whatever the session length. */
export const MAX_REPLAY_FRAMES = 5_000;

/**
 * Replay a run exactly as `replayRun` does (same tape positions, same result
 * and digests) and capture a public frame at each `stepMs` of virtual time and
 * after each action. Frames are the checkpoints a replay viewer scrubs through,
 * so it never has to re-simulate. Hidden information never enters a frame.
 */
export function replayTimeline(input: ReplayInput, stepMs: number, options: EngineOptions = {}): ReplayTimeline | DomainRejection {
  if (input.engineVersion !== ENGINE_VERSION) return rejection('VERSION_MISMATCH');
  if (!Number.isSafeInteger(stepMs) || stepMs < 1) return rejection('INVALID_STEP');
  const corrupted = rejection('CORRUPTED_REPLAY');
  if (!Array.isArray(input.actionLog) || input.actionLog.length > LIMITS.maxActionLogLength) return corrupted;
  if (!Number.isSafeInteger(input.endedAtMs) || input.endedAtMs < 0) return corrupted;
  let created: Internal | DomainRejection;
  try {
    created = createRunInternal(input.scenario, input.seed, options);
  } catch (error) {
    if (error instanceof EngineFault) return rejection('INVALID_SCENARIO');
    throw error;
  }
  if ('code' in created) return created;
  const step = Math.max(stepMs, Math.ceil(created.config.durationMs / MAX_REPLAY_FRAMES));
  const tape = created.config.tape;
  /** Number of tape items at or before `t`. */
  const itemsUpTo = (t: number) => {
    let lo = 0;
    let hi = tape.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if ((tape[mid] as TapeItem).at <= t) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  const frames: ReplayFrame[] = [];
  const events: DomainEvent[] = [];
  const orderSeq = new Map<string, EventSeq>();
  let seen = 0;
  let fills = 0;
  const capture = (s: Internal, actionIndex: number | null) => {
    const projection = projectPlayerEvents(s.events.slice(seen), events.length, fills);
    seen = s.events.length;
    events.push(...projection.events);
    fills += projection.fills.length;
    for (const [id, seq] of projection.orderSeq) orderSeq.set(id, seq);
    const account = s.ledger.accounts[PLAYER_ACTOR_ID];
    const exposure = exposureOf(s.book, PLAYER_ACTOR_ID, s.config.playerPolicy);
    if (account === undefined || !exposure.ok) throw new Error('replayTimeline: player account missing.');
    const levels = (side: 'buy' | 'sell') => Object.freeze(depth(s.book, side, 10).map((l) => Object.freeze({ priceTicks: l.priceTicks, quantity: l.quantity as never, orderCount: l.orderCount })));
    const end = s.events.last();
    frames.push(
      Object.freeze({
        atMs: s.now,
        status: s.status,
        actionIndex,
        bids: levels('buy'),
        asks: levels('sell'),
        lastTradeTicks: s.lastTradeTicks as PriceTicks | null,
        markTicks: end?.type === 'run_finished' ? end.markTicks : markOfBook(s.book, s.lastTradeTicks, s.config),
        portfolio: withReservations(account.portfolio, exposure.value),
        myOrders: Object.freeze(
          [...s.book.bids, ...s.book.asks]
            .flatMap((level) => level.orders)
            .filter((o) => o.actorId === PLAYER_ACTOR_ID)
            .map((o) => Object.freeze({ ...o, arrivalSeq: orderSeq.get(o.id) ?? (0 as EventSeq) })),
        ),
        fillCount: fills,
        eventCount: events.length,
      }),
    );
  };
  /** Time-step frames strictly before `t`, never past tape position `cursor`. */
  const stepTo = (s: Internal, t: number, cursor: number): Internal | null => {
    let current = s;
    for (let next = (Math.floor(current.now / step) + 1) * step; next < t; next += step) {
      const positioned = seek(current, Math.max(current.cursor, Math.min(itemsUpTo(next), cursor)), next);
      if (positioned === null || positioned.status !== 'running') return null;
      current = positioned;
      capture(current, null);
    }
    return current;
  };

  let s = fromState(phaseChange(created, 'ready', 'running', true).state);
  capture(s, null);
  for (const [i, record] of input.actionLog.entries()) {
    if (typeof record !== 'object' || record === null || record.seq !== i || typeof record.payload !== 'object' || record.payload === null) return corrupted;
    const cursor = record.payload.tapeCursor;
    if (typeof cursor !== 'number' || !Number.isSafeInteger(record.virtualTimestamp)) return corrupted;
    const stepped = stepTo(s, record.virtualTimestamp, cursor);
    const positioned = stepped === null ? null : seek(stepped, cursor, record.virtualTimestamp);
    const action = actionFromRecord(record);
    if (positioned === null || positioned.status !== 'running' || action === null) return corrupted;
    s = fromState(submitActionInternal(positioned, action).state);
    if (s.status === 'error') return corrupted;
    capture(s, i);
  }
  const stepped = stepTo(s, input.endedAtMs, input.endTapeCursor);
  const end = stepped === null ? null : seek(stepped, input.endTapeCursor, input.endedAtMs);
  if (end === null) return corrupted;
  // Close the session the way `finish` does, so the last frame shows the final mark.
  const closed = end.status === 'finished' ? end : fromState(endInternal(end).state);
  if (closed.status !== 'finished') return corrupted;
  capture(closed, null);
  const reveal = revealRun(closed as unknown as RunState);
  return Object.freeze({ result: finishInternal(closed), frames: Object.freeze(frames), events: Object.freeze(events), finalView: playerView(closed), reveal: 'code' in reveal ? null : reveal });
}

// ---------------------------------------------------------------------------
// Public API

/** Build an engine. Options are fixed for every run it creates. */
export function createEngine(options: EngineOptions = {}): EngineApi {
  return Object.freeze({
    engineVersion: ENGINE_VERSION,
    createRun(scenario: ScenarioDefinition, seed: string): RunState | DomainRejection {
      try {
        const r = createRunInternal(scenario, seed, options);
        return 'code' in r ? r : toState(r);
      } catch (error) {
        if (error instanceof EngineFault) return rejection('INVALID_SCENARIO');
        throw error;
      }
    },
    start: (state: RunState) => phaseChange(fromState(state), 'ready', 'running', true),
    pause: (state: RunState) => phaseChange(fromState(state), 'running', 'paused', false),
    resume: (state: RunState) => phaseChange(fromState(state), 'paused', 'running', false),
    end: (state: RunState) => endInternal(fromState(state)),
    submitAction: (state: RunState, action: PlayerAction) => submitActionInternal(fromState(state), action),
    advance: (state: RunState, maxEvents: number) => advanceInternal(fromState(state), maxEvents, null),
    advanceUntil: (state: RunState, virtualMs: number) => advanceInternal(fromState(state), null, virtualMs),
    finish: (state: RunState) => finishInternal(fromState(state)),
    getPlayerView: (state: RunState) => playerView(fromState(state)),
  });
}

/** Engine with default options (zero fees, no authored shocks). */
export const engine: EngineApi = createEngine();

/** True when `createRun` or `replayRun` returned a rejection instead of a run or result. */
export function isRejection<T extends object>(value: T | DomainRejection): value is DomainRejection {
  return typeof value === 'object' && value !== null && 'code' in value && 'message' in value;
}

/**
 * Engine-only inspection for tests and post-run reveal tooling. Never pass the
 * result to the UI: it contains private events.
 */
export function inspectRun(state: RunState): { readonly status: RunStatus; readonly cursor: number; readonly tapeLength: number; readonly events: readonly DomainEvent[]; readonly ledger: Ledger; readonly book: OrderBook; readonly fault: string | null } {
  const s = fromState(state);
  return { status: s.status, cursor: s.cursor, tapeLength: s.config.tape.length, events: s.events.slice(), ledger: s.ledger, book: s.book, fault: s.fault };
}

/** One of the player's fills with what was hidden during the run (TASK-4.3.3). */
export interface RevealedFill {
  /** The fill id as the player saw it (`fill-<n>`). */
  readonly fillId: FillId;
  readonly at: VirtualTimeMs;
  readonly priceTicks: PriceTicks;
  readonly quantity: number;
  /** The player bought (true) or sold (false). */
  readonly playerBought: boolean;
  readonly counterparty: AgentType;
  /** Hidden fair value in force when the fill happened. */
  readonly fairValueTicks: PriceTicks;
}

/** Hidden information of a finished run, for scenarios whose reveal policy allows it. */
export interface RunReveal {
  /** Every hidden fair value change that took effect, from the start value at 0 ms. */
  readonly fairValue: readonly { readonly at: VirtualTimeMs; readonly fairValueTicks: PriceTicks }[];
  readonly privateNews: readonly { readonly at: VirtualTimeMs; readonly headline: string }[];
  readonly myFills: readonly RevealedFill[];
}

/**
 * The authorized reveal (ENGINE_FORMAL_SPEC, player projection): only after the
 * round has finished, and only when the scenario's revealPolicy is
 * `reveal_private_after_finish`. Otherwise it is refused, so no caller can show
 * hidden data during a run by mistake.
 */
export function revealRun(state: RunState): RunReveal | DomainRejection {
  const s = fromState(state);
  if (s.status !== 'finished' || s.config.scenario.revealPolicy !== 'reveal_private_after_finish') return Object.freeze({ code: 'REVEAL_NOT_ALLOWED', message: DOMAIN_ERROR_MESSAGES.REVEAL_NOT_ALLOWED });
  const typeOf = new Map<string, AgentType>(s.config.agents.map((a) => [a.id, a.type]));
  const fairValue: { at: VirtualTimeMs; fairValueTicks: PriceTicks }[] = [];
  const privateNews: { at: VirtualTimeMs; headline: string }[] = [];
  const myFills: RevealedFill[] = [];
  let current = s.config.initialMidTicks as PriceTicks;
  for (const e of s.events) {
    if (e.type === 'fair_value_update') {
      current = e.fairValueTicks;
      fairValue.push(Object.freeze({ at: e.at, fairValueTicks: e.fairValueTicks }));
    } else if (e.type === 'news' && e.visibility.scope === 'private') {
      privateNews.push(Object.freeze({ at: e.at, headline: e.headline }));
    } else if (e.type === 'fill') {
      const f = e.fill;
      const playerIsMaker = f.makerActorId === PLAYER_ACTOR_ID;
      if (!playerIsMaker && f.takerActorId !== PLAYER_ACTOR_ID) continue;
      const other = playerIsMaker ? f.takerActorId : f.makerActorId;
      const counterparty = typeOf.get(other);
      if (counterparty === undefined) throw new Error(`revealRun: unknown counterparty ${other}.`);
      myFills.push(
        Object.freeze({
          fillId: `fill-${myFills.length + 1}` as FillId,
          at: e.at,
          priceTicks: f.priceTicks,
          quantity: f.quantity as number,
          playerBought: playerIsMaker ? f.aggressorSide === 'sell' : f.aggressorSide === 'buy',
          counterparty,
          fairValueTicks: current,
        }),
      );
    }
  }
  if (fairValue[0]?.at !== 0) fairValue.unshift(Object.freeze({ at: 0 as VirtualTimeMs, fairValueTicks: s.config.initialMidTicks as PriceTicks }));
  return Object.freeze({ fairValue: Object.freeze(fairValue), privateNews: Object.freeze(privateNews), myFills: Object.freeze(myFills) });
}
