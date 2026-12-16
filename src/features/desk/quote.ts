/**
 * Two-sided quote model for the trading desk (TASK-2.3). Pure: no React.
 *
 * The player edits text; every number is parsed with the locale-independent
 * integer parser, so a price is always a whole number of ticks and a size a
 * whole number of units. The analysis repeats the engine's own pre-trade
 * checks (crossed quote, free cash with the fee reservation from
 * `limitBuyReservation`, free inventory, position limit) so problems are shown
 * before submission. The engine stays the authority: anything it still
 * rejects is reported with its own reason.
 */
import { formatMinor } from '../../core/domain';
import { ZERO_FEES, type FeeSchedule } from '../../core/portfolio/ledger';
import { limitBuyReservation, riskPolicyFromScenario } from '../../core/risk';
import { exposureSummary, type ExposureSummary } from '../../core/sim';
import { LIMITS, type CashMinor, type PriceTicks, type PublicRunView, type Quantity, type ScenarioDefinition } from '../../core/types';
import { parseIntegerInput, type IntegerParseResult } from '../../shared/ui';

export interface QuoteDraft {
  readonly bid: string;
  readonly ask: string;
  readonly size: string;
}

export interface QuoteContext {
  readonly view: PublicRunView;
  readonly scenario: ScenarioDefinition;
  readonly fees?: FeeSchedule | undefined;
}

export const PRICE_BOUNDS = { min: 1, max: LIMITS.maxPriceTicks } as const;
export const SIZE_BOUNDS = { min: 1, max: LIMITS.maxQuantity } as const;

/** Field-level parse with a price-specific message for decimals ("off-tick"). */
export function parsePrice(raw: string): IntegerParseResult {
  if (/^\s*-?\d+[.,]\d*\s*$/.test(raw)) return { ok: false, message: 'Prices are whole ticks: remove the decimal part.' };
  return parseIntegerInput(raw, PRICE_BOUNDS);
}

export function parseSize(raw: string): IntegerParseResult {
  if (/^\s*-?\d+[.,]\d*\s*$/.test(raw)) return { ok: false, message: 'Sizes are whole units: remove the decimal part.' };
  return parseIntegerInput(raw, SIZE_BOUNDS);
}

export interface QuoteNumbers {
  readonly bid: number;
  readonly ask: number;
  readonly size: number;
}

export interface QuoteAnalysis {
  readonly fields: { readonly bid: IntegerParseResult; readonly ask: IntegerParseResult; readonly size: IntegerParseResult };
  /** Parsed numbers when all three fields are valid. */
  readonly numbers: QuoteNumbers | null;
  /** Market midpoint in ticks (may end in .5), or null when one side of the book is empty. */
  readonly marketMid: number | null;
  readonly bestBid: number | null;
  readonly bestAsk: number | null;
  readonly quoteMid: number | null;
  readonly spread: number | null;
  /** Quote midpoint minus market midpoint, in ticks. Positive leans toward buying. */
  readonly skew: number | null;
  /** Cash reserved while the bid rests (notional plus the worst-case fee), in minor units. */
  readonly bidReservationMinor: number | null;
  readonly positionIfBidFills: number | null;
  readonly positionIfAskFills: number | null;
  readonly summary: ExposureSummary;
  /** Problems that block submission, in display order. */
  readonly blocking: readonly string[];
  /** Non-blocking notes, e.g. a quote that will trade immediately. */
  readonly notes: readonly string[];
}

export function analyzeQuote(draft: QuoteDraft, ctx: QuoteContext): QuoteAnalysis {
  const limits = ctx.scenario.portfolio;
  const policy = riskPolicyFromScenario(ctx.scenario, ctx.fees ?? ZERO_FEES);
  const summary = exposureSummary(ctx.view, limits);
  const fields = { bid: parsePrice(draft.bid), ask: parsePrice(draft.ask), size: parseSize(draft.size) };
  const bestBid = ctx.view.bids[0]?.priceTicks ?? null;
  const bestAsk = ctx.view.asks[0]?.priceTicks ?? null;
  const marketMid = bestBid !== null && bestAsk !== null ? (bestBid + bestAsk) / 2 : null;
  const blocking: string[] = [];
  const notes: string[] = [];

  if (!fields.bid.ok) blocking.push(`Bid: ${fields.bid.message}`);
  if (!fields.ask.ok) blocking.push(`Ask: ${fields.ask.message}`);
  if (!fields.size.ok) blocking.push(`Size: ${fields.size.message}`);

  const base = { fields, marketMid, bestBid, bestAsk, summary } as const;
  if (!fields.bid.ok || !fields.ask.ok || !fields.size.ok) {
    return { ...base, numbers: null, quoteMid: null, spread: null, skew: null, bidReservationMinor: null, positionIfBidFills: null, positionIfAskFills: null, blocking, notes };
  }
  const n: QuoteNumbers = { bid: fields.bid.value, ask: fields.ask.value, size: fields.size.value };
  const quoteMid = (n.bid + n.ask) / 2;
  const spread = n.ask - n.bid;
  const reservation = limitBuyReservation(n.size as Quantity, n.bid as PriceTicks, policy);
  const bidReservationMinor = reservation.ok ? reservation.value : null;

  if (n.bid >= n.ask) blocking.push(`Crossed quote: your bid (${n.bid}) must be below your ask (${n.ask}).`);
  if (bidReservationMinor === null) blocking.push('Bid: this price and size are too large to calculate safely.');
  else if (bidReservationMinor > summary.freeCashMinor) {
    blocking.push(`Not enough free cash for the bid: it reserves ${money(bidReservationMinor)}, you have ${money(summary.freeCashMinor)} free.`);
  }
  if (n.size > summary.buyHeadroom) {
    blocking.push(`Position limit: counting your open orders you can buy ${summary.buyHeadroom} more units (limit ${limits.maxAbsInventory}).`);
  }
  if (!limits.shortAllowed && n.size > summary.freeInventory) {
    blocking.push(`Not enough free inventory for the ask: you have ${summary.freeInventory} units free.`);
  } else if (n.size > summary.sellHeadroom) {
    blocking.push(`Position limit: counting your open orders you can sell ${summary.sellHeadroom} more units.`);
  }
  if (bestAsk !== null && n.bid >= bestAsk) notes.push(`Your bid is at or above the best ask (${bestAsk}), so it will trade immediately.`);
  if (bestBid !== null && n.ask <= bestBid) notes.push(`Your ask is at or below the best bid (${bestBid}), so it will trade immediately.`);

  return {
    ...base,
    numbers: n,
    quoteMid,
    spread,
    skew: marketMid === null ? null : quoteMid - marketMid,
    bidReservationMinor,
    positionIfBidFills: summary.position + n.size,
    positionIfAskFills: summary.position - n.size,
    blocking,
    notes,
  };
}

/** Minor units as a fixed two-decimal string (the core formatter; exact for any safe integer). */
export function money(minor: number): string {
  return formatMinor(minor as CashMinor);
}

/** Initial draft: one tick inside the market on each side when possible, size 1. */
export function initialDraft(view: PublicRunView, fallbackMid: number): QuoteDraft {
  const bestBid = view.bids[0]?.priceTicks;
  const bestAsk = view.asks[0]?.priceTicks;
  const bid = bestBid ?? fallbackMid - 2;
  const ask = bestAsk ?? fallbackMid + 2;
  const inside = ask - bid > 2;
  return { bid: String(inside ? bid + 1 : bid), ask: String(inside ? ask - 1 : ask), size: '1' };
}

/** Widen (positive) or narrow (negative) the spread by moving both sides; null when a price is not valid. */
export function adjustSpread(draft: QuoteDraft, ticksPerSide: number): QuoteDraft | null {
  const bid = parsePrice(draft.bid);
  const ask = parsePrice(draft.ask);
  if (!bid.ok || !ask.ok) return null;
  return { ...draft, bid: String(clampPrice(bid.value - ticksPerSide)), ask: String(clampPrice(ask.value + ticksPerSide)) };
}

/** Shift both prices by the same number of ticks (skew up or down); null when a price is not valid. */
export function shiftQuote(draft: QuoteDraft, ticks: number): QuoteDraft | null {
  const bid = parsePrice(draft.bid);
  const ask = parsePrice(draft.ask);
  if (!bid.ok || !ask.ok) return null;
  return { ...draft, bid: String(clampPrice(bid.value + ticks)), ask: String(clampPrice(ask.value + ticks)) };
}

/** Move the quote so it sits around `mid`, keeping its spread; null when a price is not valid. */
export function centerQuote(draft: QuoteDraft, mid: number): QuoteDraft | null {
  const bid = parsePrice(draft.bid);
  const ask = parsePrice(draft.ask);
  if (!bid.ok || !ask.ok) return null;
  return shiftQuote(draft, Math.round(mid - (bid.value + ask.value) / 2));
}

function clampPrice(value: number): number {
  return Math.min(PRICE_BOUNDS.max, Math.max(PRICE_BOUNDS.min, value));
}
