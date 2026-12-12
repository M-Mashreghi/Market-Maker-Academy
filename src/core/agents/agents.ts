/**
 * Pluggable market agents (TASK-1.6, AGENT_AND_MARKET_MODELS.md).
 *
 * An agent is pure data (`AgentSpec`) plus a pure decision function. It sees
 * only an `AgentObservation`: the public book, the last trade, the public
 * reference price and its OWN account and orders. The observation type has no
 * field for latent fair value; only an informed trader receives a `signal`,
 * which the orchestrator fills with the fair value as of `now - delayMs`
 * (never a future value). Agents return intents; the orchestrator sends every
 * intent through the same validation, risk, matching and ledger path as player
 * orders. Each agent has two PRNG substreams: `agent/<id>/wake` (exogenous
 * wake times) and `agent/<id>/decide` (decisions).
 */
import type { AgentType } from '../types';
import { nextIntBelow, nextIntInRange, type PrngState } from '../engine/prng';

export interface AgentParams {
  /** Mean virtual milliseconds between wake-ups. */
  readonly meanIntervalMs: number;
  /** Largest size of any single order (bounded volume). */
  readonly maxOrderQuantity: number;
  /** Makers: half spread in ticks around their reference price. */
  readonly halfSpreadTicks: number;
  /** Inventory maker: price skew in ticks per unit of position. */
  readonly skewTicksPerUnit: number;
  /** Informed trader: signal delay and edge threshold in ticks. */
  readonly signalDelayMs: number;
  readonly edgeThresholdTicks: number;
  /** Noise taker: chance (per mille) of trading on a wake-up. */
  readonly tradeChancePerMille: number;
}

export interface AgentSpec {
  readonly id: string;
  readonly type: AgentType;
  readonly params: AgentParams;
}

export interface PublicLevel {
  readonly priceTicks: number;
  readonly quantity: number;
}

export interface OwnOrder {
  readonly id: string;
  readonly side: 'buy' | 'sell';
  readonly priceTicks: number;
  readonly remaining: number;
}

export interface AgentObservation {
  readonly now: number;
  readonly bids: readonly PublicLevel[];
  readonly asks: readonly PublicLevel[];
  readonly lastTradeTicks: number | null;
  /** Public reference price (scenario initial mid), used when the book is empty. */
  readonly referenceTicks: number;
  readonly position: number;
  readonly freeCashMinor: number;
  readonly myOrders: readonly OwnOrder[];
  /** Informed traders only: fair value as of `observedAtMs <= now - delay`. Null for everyone else. */
  readonly signal: { readonly fairValueTicks: number; readonly observedAtMs: number } | null;
}

export type AgentIntent =
  | { readonly kind: 'limit'; readonly side: 'buy' | 'sell'; readonly priceTicks: number; readonly quantity: number }
  | { readonly kind: 'market'; readonly side: 'buy' | 'sell'; readonly quantity: number }
  | { readonly kind: 'cancel'; readonly orderId: string };

export interface AgentDecision {
  readonly intents: readonly AgentIntent[];
  readonly rng: PrngState;
}

export const MAX_INTENTS_PER_WAKE = 6;

/** Documented default parameters per agent type (stylized, not calibrated). */
export function defaultParams(type: AgentType, activityPerMinute: number, takerCount: number): AgentParams {
  const base: AgentParams = {
    meanIntervalMs: 5_000,
    maxOrderQuantity: 5,
    halfSpreadTicks: 3,
    skewTicksPerUnit: 0,
    signalDelayMs: 0,
    edgeThresholdTicks: 2,
    tradeChancePerMille: 1000,
  };
  switch (type) {
    case 'noise_taker':
      // Taker arrivals across all noise takers match the scenario activity rate.
      return { ...base, meanIntervalMs: Math.max(250, Math.round((60_000 * Math.max(1, takerCount)) / Math.max(1, activityPerMinute))), maxOrderQuantity: 3, tradeChancePerMille: 800 };
    case 'uninformed_maker':
      return { ...base, meanIntervalMs: 4_000, maxOrderQuantity: 5, halfSpreadTicks: 4 };
    case 'inventory_maker':
      return { ...base, meanIntervalMs: 3_000, maxOrderQuantity: 4, halfSpreadTicks: 3, skewTicksPerUnit: 1 };
    case 'informed_trader':
      return { ...base, meanIntervalMs: 3_000, maxOrderQuantity: 3, signalDelayMs: 2_000, edgeThresholdTicks: 3 };
  }
}

/** Build agents from a scenario's `agents` list with stable ids `<type>-<n>`. */
export function agentsFromScenario(scenario: { readonly agents: ReadonlyArray<{ readonly type: AgentType; readonly count: number }>; readonly eventModel: { readonly activityPerMinute: number } }): readonly AgentSpec[] {
  const takerCount = scenario.agents.filter((a) => a.type === 'noise_taker').reduce((sum, a) => sum + a.count, 0);
  const specs: AgentSpec[] = [];
  for (const group of scenario.agents) {
    for (let i = 1; i <= group.count; i += 1) {
      specs.push(Object.freeze({ id: `${group.type.replace('_', '-')}-${i}`, type: group.type, params: Object.freeze(defaultParams(group.type, scenario.eventModel.activityPerMinute, takerCount)) }));
    }
  }
  return Object.freeze(specs);
}

/** Exogenous wake times in (0, durationMs]: gaps uniform in [mean/2, 3*mean/2]. */
export function wakeSchedule(agent: AgentSpec, rng: PrngState, durationMs: number): readonly number[] {
  const times: number[] = [];
  let state = rng;
  const mean = agent.params.meanIntervalMs;
  for (let t = 0; ; ) {
    const gap = nextIntInRange(state, Math.max(1, Math.floor(mean / 2)), Math.max(1, Math.floor((3 * mean) / 2)));
    state = gap.state;
    t += gap.value;
    if (t > durationMs) break;
    times.push(t);
  }
  return Object.freeze(times);
}

function publicReference(obs: AgentObservation): number {
  const bid = obs.bids[0]?.priceTicks;
  const ask = obs.asks[0]?.priceTicks;
  if (bid !== undefined && ask !== undefined) return Math.floor((bid + ask) / 2);
  return obs.lastTradeTicks ?? obs.referenceTicks;
}

function clampQty(q: number, max: number): number {
  return Math.max(1, Math.min(max, q));
}

/** Decide what to do on a wake-up. Pure: same observation and PRNG state give the same intents. */
export function decide(agent: AgentSpec, obs: AgentObservation, rng: PrngState): AgentDecision {
  let state = rng;
  const draw = (bound: number) => {
    const d = nextIntBelow(state, bound);
    state = d.state;
    return d.value;
  };
  const p = agent.params;
  const intents: AgentIntent[] = [];
  switch (agent.type) {
    case 'noise_taker': {
      if (draw(1000) < p.tradeChancePerMille) {
        const side = draw(2) === 0 ? 'buy' : 'sell';
        if ((side === 'buy' ? obs.asks : obs.bids).length > 0) intents.push({ kind: 'market', side, quantity: clampQty(1 + draw(p.maxOrderQuantity), p.maxOrderQuantity) });
      }
      break;
    }
    case 'uninformed_maker':
    case 'inventory_maker': {
      // Requote: cancel own resting orders, then post a fresh two-sided quote.
      for (const o of obs.myOrders) intents.push({ kind: 'cancel', orderId: o.id });
      const skew = agent.type === 'inventory_maker' ? -obs.position * p.skewTicksPerUnit : 0;
      const center = Math.max(p.halfSpreadTicks + 2, publicReference(obs) + skew + (draw(3) - 1));
      const size = clampQty(1 + draw(p.maxOrderQuantity), p.maxOrderQuantity);
      intents.push({ kind: 'limit', side: 'buy', priceTicks: center - p.halfSpreadTicks, quantity: size });
      intents.push({ kind: 'limit', side: 'sell', priceTicks: center + p.halfSpreadTicks, quantity: size });
      break;
    }
    case 'informed_trader': {
      const signal = obs.signal;
      const bestAsk = obs.asks[0]?.priceTicks;
      const bestBid = obs.bids[0]?.priceTicks;
      if (signal !== null) {
        const size = clampQty(1 + draw(p.maxOrderQuantity), p.maxOrderQuantity);
        if (bestAsk !== undefined && signal.fairValueTicks - bestAsk >= p.edgeThresholdTicks) intents.push({ kind: 'market', side: 'buy', quantity: size });
        else if (bestBid !== undefined && bestBid - signal.fairValueTicks >= p.edgeThresholdTicks) intents.push({ kind: 'market', side: 'sell', quantity: size });
      }
      break;
    }
  }
  return { intents: Object.freeze(intents.slice(0, MAX_INTENTS_PER_WAKE)), rng: state };
}
