/**
 * Performance and risk measures (TASK-6.2, docs/SCORING.md "Supporting
 * metrics"). Pure functions of the player's own fills and orders and the
 * public price path; nothing hidden is read. Every measure says how it is
 * computed, and a measure that cannot be computed is reported as unavailable
 * with the reason, never as zero.
 *
 * All money is in integer minor units and all prices in integer ticks.
 * Realized and mark-to-market results use first-in, first-out lots, so every
 * amount is an exact integer and they add up to the run's profit or loss.
 */

/** One point of the public path: the player's account and the public mark at `at`. */
export interface PathPoint {
  readonly at: number;
  readonly cashMinor: number;
  readonly position: number;
  readonly markTicks: number;
}

export interface FillInput {
  readonly at: number;
  readonly side: 'buy' | 'sell';
  readonly quantity: number;
  readonly priceTicks: number;
  readonly feeMinor: number;
}

export interface MetricsInput {
  /** Time-ordered path; the first point is the start of the session. */
  readonly points: readonly PathPoint[];
  readonly fills: readonly FillInput[];
  /** Orders the engine accepted (rejected orders are not part of the fill ratio). */
  readonly acceptedOrders: number;
  readonly acceptedQuantity: number;
  readonly rejectedOrders: number;
  readonly endMs: number;
  readonly finalMarkTicks: number;
  readonly tickValueMinor: number;
  readonly startMidTicks: number;
  readonly startInventory: number;
  readonly startCashMinor: number;
}

export type Measure<T> = { readonly available: true; readonly value: T } | { readonly available: false; readonly reason: string };

const ok = <T>(value: T): Measure<T> => ({ available: true, value });
const missing = <T>(reason: string): Measure<T> => ({ available: false, reason });

export interface EquityPoint {
  readonly at: number;
  readonly equityMinor: number;
  readonly position: number;
}

export interface Drawdown {
  /** Largest fall from an earlier equity peak, in minor units. */
  readonly amountMinor: number;
  readonly peakAt: number;
  readonly troughAt: number;
  /** The fall as a share of the peak equity, when the peak is above zero. */
  readonly shareOfPeak: number | null;
}

export interface InventoryMeasures {
  /** Largest absolute position held. */
  readonly maxAbsPosition: number;
  /** Largest distance from the starting inventory. */
  readonly maxAbsChange: number;
  /** Average distance from the starting inventory, weighted by virtual time. */
  readonly timeWeightedAbsChange: number;
}

export interface FillRatio {
  readonly filledQuantity: number;
  readonly acceptedQuantity: number;
  /** filledQuantity / acceptedQuantity: canceled and expired quantity stays in the denominator; refused orders are not in it. */
  readonly ratio: number;
}

export interface MarkoutAtHorizon {
  readonly horizonMs: number;
  /** Fills with a public price at the horizon. */
  readonly measured: number;
  /** Fills too close to the end of the session for this horizon. */
  readonly tooLate: number;
  /** Average price change in the player's favor per fill, in ticks (negative: against). */
  readonly averageTicks: Measure<number>;
  /** The same change weighted by quantity and valued in money. */
  readonly totalMinor: Measure<number>;
}

export interface PnlBreakdown {
  /** Gains and losses of units bought and sold again (first in, first out), before fees. */
  readonly realizedMinor: number;
  /** Open units valued at the final mark against their cost, before fees. */
  readonly markToMarketMinor: number;
  readonly feesMinor: number;
  /** realized + mark-to-market - fees: equals the run's profit or loss. */
  readonly pnlMinor: number;
  /** Units still open at the end (signed). */
  readonly openPosition: number;
}

export interface Metrics {
  readonly equityCurve: readonly EquityPoint[];
  readonly drawdown: Measure<Drawdown>;
  readonly inventory: Measure<InventoryMeasures>;
  readonly fillRatio: Measure<FillRatio>;
  readonly markouts: readonly MarkoutAtHorizon[];
  readonly pnl: PnlBreakdown;
  readonly rejectedOrders: number;
}

/** Virtual horizons for post-fill markouts (SCORING.md). */
export const MARKOUT_HORIZONS_MS = [1_000, 5_000, 10_000, 30_000] as const;

/** The last point at or before `at`. */
export function pointAt(points: readonly PathPoint[], at: number): PathPoint | undefined {
  let lo = 0;
  let hi = points.length - 1;
  let found: PathPoint | undefined;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const p = points[mid] as PathPoint;
    if (p.at <= at) {
      found = p;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

export function equityCurve(points: readonly PathPoint[], tickValueMinor: number): EquityPoint[] {
  return points.map((p) => ({ at: p.at, equityMinor: p.cashMinor + p.position * p.markTicks * tickValueMinor, position: p.position }));
}

export function drawdownOf(curve: readonly EquityPoint[]): Measure<Drawdown> {
  if (curve.length < 2) return missing('There are not enough price points to measure a fall in equity.');
  let peak = curve[0] as EquityPoint;
  let best: Drawdown = { amountMinor: 0, peakAt: peak.at, troughAt: peak.at, shareOfPeak: null };
  for (const p of curve) {
    if (p.equityMinor > peak.equityMinor) peak = p;
    const fall = peak.equityMinor - p.equityMinor;
    if (fall > best.amountMinor) best = { amountMinor: fall, peakAt: peak.at, troughAt: p.at, shareOfPeak: peak.equityMinor > 0 ? fall / peak.equityMinor : null };
  }
  return ok(best);
}

export function inventoryOf(points: readonly PathPoint[], start: number, endMs: number): Measure<InventoryMeasures> {
  const first = points[0];
  if (first === undefined) return missing('There is no position history.');
  const maxAbsPosition = points.reduce((m, p) => Math.max(m, Math.abs(p.position)), 0);
  const maxAbsChange = points.reduce((m, p) => Math.max(m, Math.abs(p.position - start)), 0);
  const span = endMs - first.at;
  if (span <= 0) return missing('The session lasted no time, so a time-weighted average is undefined.');
  let weighted = 0;
  for (const [i, p] of points.entries()) {
    const until = Math.min(points[i + 1]?.at ?? endMs, endMs);
    if (until > p.at) weighted += Math.abs(p.position - start) * (until - p.at);
  }
  return ok({ maxAbsPosition, maxAbsChange, timeWeightedAbsChange: weighted / span });
}

export function fillRatioOf(fills: readonly FillInput[], acceptedQuantity: number): Measure<FillRatio> {
  const filledQuantity = fills.reduce((n, f) => n + f.quantity, 0);
  if (acceptedQuantity <= 0) return missing('No order was accepted, so there is nothing to divide by.');
  return ok({ filledQuantity, acceptedQuantity, ratio: filledQuantity / acceptedQuantity });
}

export function markoutsOf(fills: readonly FillInput[], points: readonly PathPoint[], endMs: number, tickValueMinor: number, horizons: readonly number[] = MARKOUT_HORIZONS_MS): MarkoutAtHorizon[] {
  return horizons.map((horizonMs) => {
    let measured = 0;
    let tooLate = 0;
    let ticks = 0;
    let minor = 0;
    for (const f of fills) {
      const later = f.at + horizonMs <= endMs ? pointAt(points, f.at + horizonMs) : undefined;
      if (later === undefined) {
        tooLate += 1;
        continue;
      }
      const edge = (later.markTicks - f.priceTicks) * (f.side === 'buy' ? 1 : -1);
      measured += 1;
      ticks += edge;
      minor += edge * f.quantity * tickValueMinor;
    }
    const reason = fills.length === 0 ? 'No order of yours traded.' : `Every fill came less than ${horizonMs / 1_000} s before the end, so no price exists at this horizon.`;
    return {
      horizonMs,
      measured,
      tooLate,
      averageTicks: measured === 0 ? missing(reason) : ok(ticks / measured),
      totalMinor: measured === 0 ? missing(reason) : ok(minor),
    };
  });
}

/**
 * First-in, first-out lots: the starting inventory is one lot at the starting
 * mid. A fill on the other side of the open lots closes them oldest first and
 * realizes (exit - entry) per unit; the rest opens a new lot.
 */
export function pnlBreakdownOf(input: Pick<MetricsInput, 'fills' | 'finalMarkTicks' | 'tickValueMinor' | 'startMidTicks' | 'startInventory'>): PnlBreakdown {
  const lots: { qty: number; price: number }[] = input.startInventory === 0 ? [] : [{ qty: input.startInventory, price: input.startMidTicks }];
  let realizedTicks = 0;
  let feesMinor = 0;
  for (const f of input.fills) {
    feesMinor += f.feeMinor;
    const sign = f.side === 'buy' ? 1 : -1;
    let left = f.quantity;
    while (left > 0 && lots.length > 0 && Math.sign((lots[0] as { qty: number }).qty) === -sign) {
      const lot = lots[0] as { qty: number; price: number };
      const take = Math.min(left, Math.abs(lot.qty));
      // A long lot closed by a sale gains (exit - entry); a short lot closed by a purchase gains (entry - exit).
      realizedTicks += (f.priceTicks - lot.price) * take * -sign;
      lot.qty += take * sign;
      left -= take;
      if (lot.qty === 0) lots.shift();
    }
    if (left > 0) lots.push({ qty: left * sign, price: f.priceTicks });
  }
  const markToMarketTicks = lots.reduce((n, l) => n + (input.finalMarkTicks - l.price) * l.qty, 0);
  const realizedMinor = realizedTicks * input.tickValueMinor;
  const markToMarketMinor = markToMarketTicks * input.tickValueMinor;
  return { realizedMinor, markToMarketMinor, feesMinor, pnlMinor: realizedMinor + markToMarketMinor - feesMinor, openPosition: lots.reduce((n, l) => n + l.qty, 0) };
}

export function metricsOf(input: MetricsInput): Metrics {
  const curve = equityCurve(input.points, input.tickValueMinor);
  return {
    equityCurve: curve,
    drawdown: drawdownOf(curve),
    inventory: inventoryOf(input.points, input.startInventory, input.endMs),
    fillRatio: fillRatioOf(input.fills, input.acceptedQuantity),
    markouts: markoutsOf(input.fills, input.points, input.endMs, input.tickValueMinor),
    pnl: pnlBreakdownOf(input),
    rejectedOrders: input.rejectedOrders,
  };
}
