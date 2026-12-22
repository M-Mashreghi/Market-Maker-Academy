/**
 * After-run explanation of hidden information (TASK-4.3.3). Built only from
 * the engine's authorized reveal, which exists only for finished runs of
 * scenarios with `reveal_private_after_finish`.
 */
import { defaultParams } from '../../core/agents';
import type { RevealedFill, RunReveal } from '../../core/sim';
import type { AgentType } from '../../core/types';

export const COUNTERPARTY_LABEL: Readonly<Record<AgentType, string>> = {
  noise_taker: 'A customer trading at random',
  uninformed_maker: 'Another market maker',
  inventory_maker: 'A market maker managing its inventory',
  informed_trader: 'The informed trader',
};

/** Ticks the fill was worth to the player against the hidden value: plus is good for the player. */
export const hiddenEdge = (f: RevealedFill): number => (f.playerBought ? f.fairValueTicks - f.priceTicks : f.priceTicks - f.fairValueTicks);

/** How the informed trader plays, from the engine's own parameters (fairness rules, TASK-4.3.3). */
export function informedTraderRules(): string {
  const p = defaultParams('informed_trader', 1, 1);
  const sec = (ms: number) => `${ms / 1_000} ${ms === 1_000 ? 'second' : 'seconds'}`;
  return `It learned the hidden value ${sec(p.signalDelayMs)} late, looked at the same public order book as everyone about every ${sec(p.meanIntervalMs)}, and traded only at prices at least ${p.edgeThresholdTicks} ticks better than the value it knew, at most ${p.maxOrderQuantity} units at a time. Its orders went through the same order book, risk checks and accounts as yours. It could not see the future, or your orders before they were in the book.`;
}

export interface RevealSummary {
  readonly startTicks: number;
  readonly endTicks: number;
  readonly lowTicks: number;
  readonly highTicks: number;
  readonly informedFills: number;
  readonly otherFills: number;
  /** Quantity-weighted average edge in ticks, or null without such fills. */
  readonly informedEdge: number | null;
  readonly otherEdge: number | null;
}

const weightedEdge = (fills: readonly RevealedFill[]) => {
  const qty = fills.reduce((n, f) => n + f.quantity, 0);
  return qty === 0 ? null : fills.reduce((n, f) => n + hiddenEdge(f) * f.quantity, 0) / qty;
};

export function summarizeReveal(r: RunReveal): RevealSummary {
  const values = r.fairValue.map((p) => p.fairValueTicks as number);
  const informed = r.myFills.filter((f) => f.counterparty === 'informed_trader');
  const others = r.myFills.filter((f) => f.counterparty !== 'informed_trader');
  return {
    startTicks: values[0] ?? 0,
    endTicks: values.at(-1) ?? 0,
    lowTicks: Math.min(...values),
    highTicks: Math.max(...values),
    informedFills: informed.length,
    otherFills: others.length,
    informedEdge: weightedEdge(informed),
    otherEdge: weightedEdge(others),
  };
}

/** Hidden value just before and at a moment, to describe what a private headline did. */
export function hiddenMove(r: RunReveal, at: number): { readonly before: number; readonly after: number } {
  let before = r.fairValue[0]?.fairValueTicks as number;
  let after = before;
  for (const p of r.fairValue) {
    if (p.at < at) before = p.fairValueTicks;
    if (p.at <= at) after = p.fairValueTicks;
  }
  return { before, after };
}
