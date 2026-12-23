/**
 * Latent fair value, volatility regimes and scheduled news shocks (TASK-1.5,
 * AGENT_AND_MARKET_MODELS.md). The model is stylized and synthetic; it is not
 * calibrated to any real market and makes no predictive claim.
 *
 * Process (all integers, one step every `stepIntervalMs` of virtual time):
 *   pull   = trunc((anchor - value) * meanReversionPerMille / 1000)   (toward anchor)
 *   noise  = uniform integer in [-vol, +vol], vol from the active volatility regime
 *   drift  = sign(driftPerMille) with probability |driftPerMille| / 1000, else 0
 *   value  = clamp(value + pull + noise + drift, minTicks, maxTicks)
 * Shocks add `deltaTicks` exactly at `atMs` (and move the anchor with them, so
 * mean reversion does not undo news), then clamp.
 *
 * The path is exogenous: it is generated up front from its own PRNG substream,
 * so player actions cannot change it. Fair-value events are PRIVATE; only news
 * marked public is visible before the run's authorized reveal.
 */
import type { PriceTicks, Visibility } from '../types';
import { nextIntBelow, nextIntInRange, type PrngState } from '../engine/prng';

export interface VolatilityRegime {
  /** Virtual time from which this regime applies (first regime must start at 0). */
  readonly fromMs: number;
  /** Maximum absolute noise per step, in ticks. */
  readonly volatilityTicks: number;
}

export interface NewsShock {
  readonly id: string;
  readonly atMs: number;
  readonly deltaTicks: number;
  readonly headline: string;
  /** Public news is shown when it happens; private news only after authorized reveal. */
  readonly visibility: 'public' | 'private';
}

export interface FairValueConfig {
  readonly initialTicks: number;
  readonly minTicks: number;
  readonly maxTicks: number;
  readonly stepIntervalMs: number;
  readonly durationMs: number;
  readonly meanReversionPerMille: number;
  readonly driftPerMille: number;
  readonly regimes: readonly VolatilityRegime[];
  readonly shocks: readonly NewsShock[];
}

export type MarketEvent =
  | { readonly type: 'fair_value_update'; readonly at: number; readonly fairValueTicks: PriceTicks; readonly cause: 'step' | 'shock'; readonly shockId?: string; readonly visibility: Visibility }
  | { readonly type: 'news'; readonly at: number; readonly shockId: string; readonly headline: string; readonly publicImpactTicks: number | null; readonly visibility: Visibility };

/**
 * Sum of the price impacts announced by PUBLIC headlines up to and including
 * `at`, plus the time of the latest one. This is the authored, public meaning
 * of the headline; it never reads fair value, and private news has no impact here.
 */
export function publicNewsAt(path: readonly MarketEvent[], at: number): { readonly impactTicks: number; readonly latestAt: number | null } {
  let impactTicks = 0;
  let latestAt: number | null = null;
  for (const e of path) {
    if (e.at > at) break;
    if (e.type !== 'news' || e.visibility.scope !== 'public' || e.publicImpactTicks === null) continue;
    impactTicks += e.publicImpactTicks;
    latestAt = e.at;
  }
  return { impactTicks, latestAt };
}

const MAX_TICKS = 100_000_000;
const MAX_DURATION_MS = 1_800_000; // scenario schema: 1800 virtual seconds
const MAX_VOLATILITY = 10_000;
const MAX_STEPS = 100_000;

type Validation = { readonly ok: true; readonly value: FairValueConfig } | { readonly ok: false; readonly problems: readonly string[] };

function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v);
}

/**
 * Validate untrusted scenario parameters. Returns every problem found (for
 * scenario authors), never a partially valid config. Rejects non-finite,
 * fractional, out-of-range and impossible combinations.
 */
export function validateFairValueConfig(raw: unknown): Validation {
  const problems: string[] = [];
  if (typeof raw !== 'object' || raw === null) return { ok: false, problems: ['config must be an object'] };
  const c = raw as Record<string, unknown>;
  const intIn = (name: string, min: number, max: number) => {
    const v = c[name];
    if (!isInt(v) || v < min || v > max) problems.push(`${name} must be an integer from ${min} to ${max}, found ${String(v)}`);
  };
  intIn('minTicks', 1, MAX_TICKS);
  intIn('maxTicks', 1, MAX_TICKS);
  intIn('initialTicks', 1, MAX_TICKS);
  intIn('stepIntervalMs', 1, MAX_DURATION_MS);
  intIn('durationMs', 1, MAX_DURATION_MS);
  intIn('meanReversionPerMille', 0, 1000);
  intIn('driftPerMille', -1000, 1000);
  if (problems.length === 0) {
    const { minTicks, maxTicks, initialTicks, stepIntervalMs, durationMs } = c as unknown as FairValueConfig;
    if (minTicks > maxTicks) problems.push('minTicks must not exceed maxTicks');
    if (initialTicks < minTicks || initialTicks > maxTicks) problems.push('initialTicks must lie within [minTicks, maxTicks]');
    if (Math.floor(durationMs / stepIntervalMs) > MAX_STEPS) problems.push(`durationMs / stepIntervalMs must not exceed ${MAX_STEPS} steps`);
  }
  const regimes = c.regimes;
  if (!Array.isArray(regimes) || regimes.length === 0 || regimes.length > 100) {
    problems.push('regimes must be a non-empty array of at most 100 entries');
  } else {
    regimes.forEach((r: unknown, i) => {
      const reg = r as Record<string, unknown> | null;
      if (!reg || !isInt(reg.fromMs) || reg.fromMs < 0) problems.push(`regimes[${i}].fromMs must be a non-negative integer`);
      if (!reg || !isInt(reg.volatilityTicks) || reg.volatilityTicks < 0 || reg.volatilityTicks > MAX_VOLATILITY) problems.push(`regimes[${i}].volatilityTicks must be an integer from 0 to ${MAX_VOLATILITY}`);
      const prev = regimes[i - 1] as Record<string, unknown> | undefined;
      if (i === 0 && reg?.fromMs !== 0) problems.push('regimes[0].fromMs must be 0');
      if (prev && reg && isInt(prev.fromMs) && isInt(reg.fromMs) && reg.fromMs <= prev.fromMs) problems.push(`regimes[${i}].fromMs must be strictly increasing`);
    });
  }
  const shocks = c.shocks;
  if (!Array.isArray(shocks) || shocks.length > 100) {
    problems.push('shocks must be an array of at most 100 entries');
  } else {
    const ids = new Set<unknown>();
    shocks.forEach((s: unknown, i) => {
      const sh = s as Record<string, unknown> | null;
      if (!sh || typeof sh.id !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(sh.id)) problems.push(`shocks[${i}].id must be 1-32 letters, digits, "_" or "-"`);
      else if (ids.has(sh.id)) problems.push(`shocks[${i}].id "${sh.id}" is duplicated`);
      ids.add(sh?.id);
      if (!sh || !isInt(sh.atMs) || sh.atMs < 0 || (isInt(c.durationMs) && sh.atMs > c.durationMs)) problems.push(`shocks[${i}].atMs must be an integer within the run duration`);
      if (!sh || !isInt(sh.deltaTicks) || sh.deltaTicks === 0 || Math.abs(sh.deltaTicks) > MAX_TICKS) problems.push(`shocks[${i}].deltaTicks must be a non-zero integer`);
      if (!sh || typeof sh.headline !== 'string' || sh.headline.length < 3 || sh.headline.length > 140) problems.push(`shocks[${i}].headline must be 3-140 characters`);
      if (!sh || (sh.visibility !== 'public' && sh.visibility !== 'private')) problems.push(`shocks[${i}].visibility must be "public" or "private"`);
    });
  }
  if (problems.length > 0) return { ok: false, problems };
  const cfg = c as unknown as FairValueConfig;
  return {
    ok: true,
    value: Object.freeze({
      ...cfg,
      regimes: Object.freeze(cfg.regimes.map((r) => Object.freeze({ fromMs: r.fromMs, volatilityTicks: r.volatilityTicks }))),
      shocks: Object.freeze([...cfg.shocks].sort((a, b) => a.atMs - b.atMs || (a.id < b.id ? -1 : 1)).map((s) => Object.freeze({ ...s }))),
    }),
  };
}

function volatilityAt(regimes: readonly VolatilityRegime[], at: number): number {
  let vol = regimes[0]?.volatilityTicks ?? 0;
  for (const r of regimes) if (r.fromMs <= at) vol = r.volatilityTicks;
  return vol;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const PRIVATE: Visibility = Object.freeze({ scope: 'private' });
const PUBLIC: Visibility = Object.freeze({ scope: 'public' });

/**
 * Generate the full exogenous path. Events are ordered by time; at equal time
 * the step comes first, then shocks in (atMs, id) order with their news event.
 * Uses only `rng`; the same config and PRNG state always give the same path.
 */
export function generateFairValuePath(config: FairValueConfig, rng: PrngState): readonly MarketEvent[] {
  const events: MarketEvent[] = [];
  let value = config.initialTicks;
  let anchor = config.initialTicks;
  let state = rng;
  let shockIndex = 0;
  const applyShocksUpTo = (t: number) => {
    for (let s = config.shocks[shockIndex]; s !== undefined && s.atMs <= t; s = config.shocks[shockIndex]) {
      shockIndex += 1;
      value = clamp(value + s.deltaTicks, config.minTicks, config.maxTicks);
      anchor = clamp(anchor + s.deltaTicks, config.minTicks, config.maxTicks);
      const vis = s.visibility === 'public' ? PUBLIC : PRIVATE;
      events.push(Object.freeze({ type: 'news', at: s.atMs, shockId: s.id, headline: s.headline, publicImpactTicks: s.visibility === 'public' ? s.deltaTicks : null, visibility: vis }));
      events.push(Object.freeze({ type: 'fair_value_update', at: s.atMs, fairValueTicks: value as PriceTicks, cause: 'shock', shockId: s.id, visibility: PRIVATE }));
    }
  };
  events.push(Object.freeze({ type: 'fair_value_update', at: 0, fairValueTicks: value as PriceTicks, cause: 'step', visibility: PRIVATE }));
  applyShocksUpTo(0);
  for (let t = config.stepIntervalMs; t <= config.durationMs; t += config.stepIntervalMs) {
    // Shocks strictly before this step happen first, at their own timestamps.
    applyShocksUpTo(t - 1);
    const vol = volatilityAt(config.regimes, t);
    const pull = Math.trunc(((anchor - value) * config.meanReversionPerMille) / 1000);
    const noise = nextIntInRange(state, -vol, vol);
    state = noise.state;
    let drift = 0;
    if (config.driftPerMille !== 0) {
      const roll = nextIntBelow(state, 1000);
      state = roll.state;
      if (roll.value < Math.abs(config.driftPerMille)) drift = Math.sign(config.driftPerMille);
    }
    value = clamp(value + pull + noise.value + drift, config.minTicks, config.maxTicks);
    events.push(Object.freeze({ type: 'fair_value_update', at: t, fairValueTicks: value as PriceTicks, cause: 'step', visibility: PRIVATE }));
    applyShocksUpTo(t);
  }
  applyShocksUpTo(config.durationMs);
  return Object.freeze(events);
}

/** Latest fair value at or before `at` (engine-only helper). */
export function fairValueAt(path: readonly MarketEvent[], at: number): number | null {
  let value: number | null = null;
  for (const e of path) {
    if (e.at > at) break;
    if (e.type === 'fair_value_update') value = e.fairValueTicks;
  }
  return value;
}

export interface ShockDiagnostics {
  readonly shockId: string;
  readonly atMs: number;
  readonly valueBefore: number;
  readonly valueAfter: number;
  readonly valueAtWindowEnd: number;
  /** Largest absolute distance from valueBefore within (atMs, atMs + windowMs]. */
  readonly maxExcursionTicks: number;
}

/** Post-shock diagnostics for debriefs: value before, immediately after, and over a window. */
export function shockDiagnostics(path: readonly MarketEvent[], shockId: string, windowMs: number): ShockDiagnostics | null {
  const index = path.findIndex((e) => e.type === 'fair_value_update' && e.cause === 'shock' && e.shockId === shockId);
  const shock = path[index];
  if (index < 0 || shock === undefined || shock.type !== 'fair_value_update') return null;
  let before = shock.fairValueTicks as number;
  for (let i = index - 1; i >= 0; i -= 1) {
    const e = path[i];
    if (e?.type === 'fair_value_update') {
      before = e.fairValueTicks;
      break;
    }
  }
  let atEnd: number = shock.fairValueTicks;
  let maxExcursion = Math.abs(shock.fairValueTicks - before);
  for (const e of path.slice(index + 1)) {
    if (e.at > shock.at + windowMs) break;
    if (e.type === 'fair_value_update') {
      atEnd = e.fairValueTicks;
      maxExcursion = Math.max(maxExcursion, Math.abs(e.fairValueTicks - before));
    }
  }
  return { shockId, atMs: shock.at, valueBefore: before, valueAfter: shock.fairValueTicks, valueAtWindowEnd: atEnd, maxExcursionTicks: maxExcursion };
}

/**
 * Player-visible projection of market events before the authorized reveal:
 * only public events survive. Fair value is always private, so it never appears.
 */
export function publicMarketEvents(path: readonly MarketEvent[]): readonly MarketEvent[] {
  return path.filter((e) => e.visibility.scope === 'public');
}

/**
 * The observable market price is derived from the public book only, as the sum
 * of best bid and best ask in half-ticks (mid = value / 2) so it stays an
 * integer. Null when either side is empty. Latent fair value is never an input.
 */
export function observableMidHalfTicks(bestBidTicks: number | null, bestAskTicks: number | null): number | null {
  return bestBidTicks === null || bestAskTicks === null ? null : bestBidTicks + bestAskTicks;
}

/**
 * Default mapping from a v1 scenario's `eventModel` (schema has no shock list
 * yet) to a fair-value config. Bounds are +/-50% of the initial mid, one step
 * per virtual second. `calm` mean-reverts (20 per mille); other models do not.
 * Authored shocks are passed in explicitly until the scenario schema grows them.
 */
export function fairValueConfigFromScenario(
  scenario: {
    readonly durationVirtualSec: number;
    readonly asset: { readonly initialMidTicks: number };
    readonly eventModel: { readonly type: string; readonly volatilityTicks: number; readonly regimes?: readonly VolatilityRegime[] };
  },
  shocks: readonly NewsShock[] = [],
): Validation {
  const mid = scenario.asset.initialMidTicks;
  return validateFairValueConfig({
    initialTicks: mid,
    minTicks: Math.max(1, Math.ceil(mid / 2)),
    maxTicks: Math.min(MAX_TICKS, mid + Math.floor(mid / 2)),
    stepIntervalMs: 1_000,
    durationMs: scenario.durationVirtualSec * 1_000,
    meanReversionPerMille: scenario.eventModel.type === 'calm' ? 20 : 0,
    driftPerMille: 0,
    regimes: scenario.eventModel.regimes ?? [{ fromMs: 0, volatilityTicks: scenario.eventModel.volatilityTicks }],
    shocks,
  });
}
