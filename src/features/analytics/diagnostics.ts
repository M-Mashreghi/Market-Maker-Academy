/**
 * Rule-based educational diagnostics (TASK-6.4). Fixed, documented rules over
 * the player's own fills, orders and rejections and the public price path.
 * Each diagnosis carries the times of its evidence, a lesson to read, and a
 * caveat: the rules find patterns that go together with a weaker result; they
 * never claim that a pattern caused it. A rule without enough data stays
 * silent rather than guess.
 */
import { RISK_REJECTION_CODES } from '../../core/sim';
import type { MarketSample } from '../../app/adapter';
import type { DomainErrorCode, DomainEvent, RunResult, ScenarioDefinition } from '../../core/types';
import { fillRows } from '../account/account';
import { clockText } from '../market/series';
import { pointAt, type FillInput, type PathPoint } from './metrics';

export interface Placement {
  readonly at: number;
  readonly side: 'buy' | 'sell';
  readonly priceTicks: number;
  /** Public price when the order was placed. */
  readonly markTicks: number;
}

export interface Rejection {
  readonly at: number;
  readonly code: DomainErrorCode;
  readonly message: string;
}

export interface DiagnosticInput {
  readonly points: readonly PathPoint[];
  readonly fills: readonly FillInput[];
  /** Accepted limit orders with the public price at placement. */
  readonly placements: readonly Placement[];
  readonly acceptedOrders: number;
  readonly rejections: readonly Rejection[];
  readonly endMs: number;
  readonly startInventory: number;
  readonly maxAbsInventory: number;
}

export interface Evidence {
  readonly atMs: number;
  readonly text: string;
}

export type DiagnosisId = 'sustained_inventory' | 'many_rejections' | 'wide_quotes' | 'adverse_markouts';

export interface Diagnosis {
  readonly id: DiagnosisId;
  readonly title: string;
  readonly text: string;
  readonly evidence: readonly Evidence[];
  readonly lessonId: string;
  readonly lessonTitle: string;
  /** What the pattern does not show. */
  readonly caveat: string;
}

/** The documented thresholds (docs/SCORING.md "Diagnostics"). */
export const RULES = {
  /** Sustained inventory: at least this far from the starting units... */
  inventoryUnits: (limit: number) => Math.max(3, Math.ceil(limit / 2)),
  /** ...without a break for at least this long. */
  inventoryMs: 30_000,
  /** Many rejections: at least this many, and at least this share of all orders sent. */
  minRejections: 3,
  rejectionShare: 0.25,
  /** Wide quotes: at least this many limit orders, half of them at least this far from the public price, and at most this many fills per order. */
  minPlacements: 5,
  wideTicks: 8,
  maxFillRatioForWide: 0.2,
  /** Adverse markouts: horizon, minimum measured fills, average and share against the player. */
  markoutMs: 10_000,
  minMarkoutFills: 5,
  adverseTicks: -2,
  adverseShare: 0.6,
} as const;

const CAUSE = 'This is a pattern in your run, not proof of what caused your result.';

function sustainedInventory(input: DiagnosticInput): Diagnosis | null {
  const threshold = RULES.inventoryUnits(input.maxAbsInventory);
  let best: { from: number; to: number; peak: number } | null = null;
  let from: number | null = null;
  let peak = 0;
  const close = (to: number) => {
    if (from !== null && to - from >= RULES.inventoryMs && (best === null || to - from > best.to - best.from)) best = { from, to, peak };
    from = null;
    peak = 0;
  };
  for (const p of input.points) {
    if (p.at > input.endMs) break;
    const away = Math.abs(p.position - input.startInventory);
    if (away >= threshold) {
      if (from === null) from = p.at;
      peak = Math.max(peak, away);
    } else close(p.at);
  }
  close(input.endMs);
  if (best === null) return null;
  const { from: start, to, peak: most } = best as { from: number; to: number; peak: number };
  return {
    id: 'sustained_inventory',
    title: 'You held a large position for a long time',
    text: `From ${clockText(start)} to ${clockText(to)} your position stayed at least ${threshold} units away from where you started (up to ${most}). While you hold units, every price move changes your result. Moving both prices against the position (quote skew) is one way to bring it back.`,
    evidence: [
      { atMs: start, text: `Position reached ${threshold} or more units from the start.` },
      { atMs: to, text: 'Position came back within the threshold, or the session ended.' },
    ],
    lessonId: 'L09',
    lessonTitle: 'Quote Skew',
    caveat: `${CAUSE} Holding a position can also pay when the price moves your way.`,
  };
}

function manyRejections(input: DiagnosticInput): Diagnosis | null {
  const n = input.rejections.length;
  const sent = n + input.acceptedOrders;
  if (n < RULES.minRejections || n / sent < RULES.rejectionShare) return null;
  const risk = input.rejections.filter((r) => (RISK_REJECTION_CODES as readonly string[]).includes(r.code)).length;
  const riskMostly = risk * 2 >= n;
  return {
    id: 'many_rejections',
    title: 'Many of your orders were refused',
    text: `${n} of your ${sent} orders (${Math.round((n / sent) * 100)}%) were refused, so they never reached the market. ${riskMostly ? 'Most were refused by a risk check (a limit on cash, units or position): check what you hold before sending.' : 'Most were refused because of the order itself (price, size or type): check the order rules.'}`,
    evidence: input.rejections.slice(0, 3).map((r) => ({ atMs: r.at, text: r.message })),
    lessonId: riskMostly ? 'L14' : 'L10',
    lessonTitle: riskMostly ? 'Drawdown and Position Limits' : 'Limit and Market Orders',
    caveat: 'Refused orders change nothing in your account; they only cost you time in the market.',
  };
}

function wideQuotes(input: DiagnosticInput): Diagnosis | null {
  const p = input.placements;
  if (p.length < RULES.minPlacements) return null;
  const far = p.filter((x) => Math.abs(x.priceTicks - x.markTicks) >= RULES.wideTicks);
  if (far.length * 2 < p.length) return null;
  // Fills per limit order placed: a simple, documented proxy for "rarely traded".
  if (input.fills.length / p.length > RULES.maxFillRatioForWide) return null;
  const widest = [...far].sort((a, b) => Math.abs(b.priceTicks - b.markTicks) - Math.abs(a.priceTicks - a.markTicks) || a.at - b.at).slice(0, 3);
  return {
    id: 'wide_quotes',
    title: 'Your prices were far from the market and rarely traded',
    text: `${far.length} of your ${p.length} limit orders were placed ${RULES.wideTicks} ticks or more from the public price, and you had ${input.fills.length} ${input.fills.length === 1 ? 'fill' : 'fills'}. Wider prices earn more per fill but are accepted less often.`,
    evidence: widest.map((x) => ({ atMs: x.at, text: `${x.side === 'buy' ? 'Buy' : 'Sell'} at ${x.priceTicks} ticks with the public price at ${x.markTicks} (${Math.abs(x.priceTicks - x.markTicks)} ticks away).` })),
    lessonId: 'L07',
    lessonTitle: 'Spread Versus Fill Rate',
    caveat: `${CAUSE} Wide prices are a sensible choice in a fast or uncertain market.`,
  };
}

function adverseMarkouts(input: DiagnosticInput): Diagnosis | null {
  const measured = input.fills.flatMap((f) => {
    if (f.at + RULES.markoutMs > input.endMs) return [];
    const later = pointAt(input.points, f.at + RULES.markoutMs);
    return later === undefined ? [] : [{ fill: f, edge: (later.markTicks - f.priceTicks) * (f.side === 'buy' ? 1 : -1), later: later.markTicks }];
  });
  if (measured.length < RULES.minMarkoutFills) return null;
  const average = measured.reduce((n, m) => n + m.edge, 0) / measured.length;
  const against = measured.filter((m) => m.edge < 0).length;
  if (average > RULES.adverseTicks || against / measured.length < RULES.adverseShare) return null;
  const worst = [...measured].sort((a, b) => a.edge - b.edge || a.fill.at - b.fill.at).slice(0, 3);
  return {
    id: 'adverse_markouts',
    title: 'Prices tended to move against you after your fills',
    text: `Ten seconds after ${against} of your ${measured.length} measurable fills the public price had moved against you, by ${Math.abs(average).toFixed(1)} ticks on average. When this happens often, cancelling or widening quotes after a price move can help.`,
    evidence: worst.map((m) => ({ atMs: m.fill.at, text: `${m.fill.side === 'buy' ? 'Bought' : 'Sold'} ${m.fill.quantity} at ${m.fill.priceTicks}; ten seconds later the public price was ${m.later} (${m.edge} ticks).` })),
    lessonId: 'L15',
    lessonTitle: 'Adverse Selection',
    caveat: `${CAUSE} It goes together with trading against better-informed or faster traders, but it can also be chance; it does not show who traded with you or why the price moved.`,
  };
}

/** Every diagnosis whose rule fires, in a fixed order. */
export function diagnose(input: DiagnosticInput): readonly Diagnosis[] {
  return [sustainedInventory(input), manyRejections(input), wideQuotes(input), adverseMarkouts(input)].filter((d): d is Diagnosis => d !== null);
}

/** Diagnostic input from a finished run: the player's own events and public samples only. */
export function diagnosticInputOfRun(events: readonly DomainEvent[], samples: readonly MarketSample[], result: RunResult, scenario: ScenarioDefinition): DiagnosticInput {
  const start: PathPoint = { at: 0, cashMinor: scenario.portfolio.initialCashMinor, position: scenario.portfolio.initialInventory, markTicks: scenario.asset.initialMidTicks };
  const end: PathPoint = { at: result.endedAtMs, cashMinor: result.finalPortfolio.cashMinor, position: result.finalPortfolio.position, markTicks: result.valuation.markTicks };
  const points = [start, ...samples.filter((x) => x.at > 0 && x.at < result.endedAtMs).map((x) => ({ at: x.at, cashMinor: x.cashMinor, position: x.position, markTicks: x.markTicks })), end];
  const placements: Placement[] = [];
  const rejections: Rejection[] = [];
  let acceptedOrders = 0;
  for (const e of events) {
    if (e.type === 'order_accepted') {
      acceptedOrders += 1;
      // The public price just before the order: the last point strictly earlier, else the start.
      if (e.order.kind === 'limit') placements.push({ at: e.at, side: e.order.side, priceTicks: e.order.priceTicks, markTicks: (pointAt(points, e.at - 1) ?? start).markTicks });
    } else if (e.type === 'order_rejected') rejections.push({ at: e.at, code: e.rejection.code, message: e.rejection.message });
  }
  return {
    points,
    fills: fillRows(events, scenario).map((r) => ({ at: r.at, side: r.side, quantity: r.quantity, priceTicks: r.priceTicks, feeMinor: r.feeMinor })),
    placements,
    acceptedOrders,
    rejections,
    endMs: result.endedAtMs,
    startInventory: scenario.portfolio.initialInventory,
    maxAbsInventory: scenario.portfolio.maxAbsInventory,
  };
}
