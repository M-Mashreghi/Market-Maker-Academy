/**
 * Debrief measures (TASK-2.7.4, docs/SCORING.md). Pure: every number comes
 * from the player's own events, public price samples and the engine result.
 * There is deliberately no single 0-100 score.
 */
import type { MarketSample, RunSnapshot } from '../../app/adapter';
import { createEngine, isRejection } from '../../core/sim';
import type { DomainEvent, RunResult, ScenarioDefinition } from '../../core/types';
import { fillRows, type FillRow } from '../account/account';
import { clockText, sampleAt } from '../market/series';
import type { GameMode } from '../play/modes';

export const MARKOUT_MS = 10_000;

/** The public price of one sample, by the engine's own mark rule. */
export function markOf(s: MarketSample, scenario: ScenarioDefinition): number {
  return s.bidTicks !== null && s.askTicks !== null ? Math.floor((s.bidTicks + s.askTicks) / 2) : (s.lastTradeTicks ?? scenario.asset.initialMidTicks);
}

/** Largest fall of equity from an earlier peak, in minor units (zero or more). */
export function maxDrawdown(samples: readonly MarketSample[], scenario: ScenarioDefinition): number {
  let peak = -Infinity;
  let worst = 0;
  for (const s of samples) {
    const equity = s.cashMinor + s.position * markOf(s, scenario) * scenario.asset.tickValueMinor;
    peak = Math.max(peak, equity);
    worst = Math.max(worst, peak - equity);
  }
  return worst;
}

export interface OrderStats {
  readonly placed: number;
  readonly rejected: number;
  readonly quantityPlaced: number;
  readonly quantityFilled: number;
  /** Milliseconds with at least one open buy and one open sell order. */
  readonly twoSidedMs: number;
}

/** Follow the player's orders through the event log. */
export function orderStats(events: readonly DomainEvent[], endMs: number, rows: readonly FillRow[]): OrderStats {
  const open = new Map<string, { side: 'buy' | 'sell'; remaining: number }>();
  const fills = new Map(rows.map((r) => [r.eventSeq, r]));
  let placed = 0;
  let rejected = 0;
  let quantityPlaced = 0;
  let twoSidedMs = 0;
  let since = 0;
  const isTwoSided = () => {
    const sides = new Set([...open.values()].map((o) => o.side));
    return sides.size === 2;
  };
  for (const e of events) {
    if (isTwoSided()) twoSidedMs += e.at - since;
    since = e.at;
    if (e.type === 'order_accepted') {
      placed += 1;
      quantityPlaced += e.order.quantity;
      open.set(e.order.id, { side: e.order.side, remaining: e.order.quantity });
    } else if (e.type === 'order_rejected') rejected += 1;
    else if (e.type === 'order_canceled' || e.type === 'order_expired') open.delete(e.orderId);
    else if (e.type === 'fill') {
      const r = fills.get(e.seq);
      const order = r === undefined ? undefined : open.get(r.orderId);
      if (r !== undefined && order !== undefined) {
        order.remaining -= r.quantity;
        if (order.remaining <= 0) open.delete(r.orderId);
      }
    }
  }
  if (isTwoSided()) twoSidedMs += endMs - since;
  return { placed, rejected, quantityPlaced, quantityFilled: rows.reduce((n, r) => n + r.quantity, 0), twoSidedMs };
}

export interface Markout {
  readonly row: FillRow;
  readonly laterTicks: number;
  /** Price change after the fill in the player's favor (negative: against), in ticks. */
  readonly edgeTicks: number;
}

/** Public price ten seconds after each fill against the fill price; fills too close to the end are left out. */
export function markouts(rows: readonly FillRow[], samples: readonly MarketSample[], endMs: number, scenario: ScenarioDefinition): readonly Markout[] {
  return rows.flatMap((row) => {
    const later = row.at + MARKOUT_MS <= endMs ? sampleAt(samples, row.at + MARKOUT_MS) : undefined;
    if (later === undefined) return [];
    const laterTicks = markOf(later, scenario);
    return [{ row, laterTicks, edgeTicks: (laterTicks - row.priceTicks) * (row.side === 'buy' ? 1 : -1) }];
  });
}

/** The same market, seed and ending time with no player orders at all: an actual engine run, not an estimate. */
export function doNothingPnl(mode: GameMode, result: RunResult): number | null {
  const api = createEngine(mode.engineOptions);
  const created = api.createRun(mode.scenario, result.seed);
  if (isRejection(created)) return null;
  return api.finish(api.advanceUntil(api.start(created).state, result.endedAtMs).state).valuation.pnlMinor;
}

/** A fill this far from the public price just before it (1% of the starting price) is a gap in the simulated market. */
export const GAP_TICKS = 100;

/**
 * Fills in the player's favor far away from the public price. Simulated
 * takers accept any price when the book is thin (docs/ENGINE_ASSUMPTIONS.md),
 * so this profit says nothing about quoting skill and the debrief says so.
 */
export function gapFills(rows: readonly FillRow[], samples: readonly MarketSample[], scenario: ScenarioDefinition): readonly FillRow[] {
  return rows.filter((row) => {
    const before = sampleAt(samples, row.at - 1) ?? samples[0];
    if (before === undefined) return false;
    return (markOf(before, scenario) - row.priceTicks) * (row.side === 'buy' ? 1 : -1) >= GAP_TICKS;
  });
}

export interface Debrief {
  readonly result: RunResult;
  readonly rows: readonly FillRow[];
  readonly stats: OrderStats;
  readonly drawdownMinor: number;
  readonly largestPosition: number;
  readonly twoSidedShare: number;
  readonly averageMarkoutTicks: number | null;
  readonly markoutCount: number;
  readonly doNothingPnlMinor: number | null;
  readonly lesson: string;
}

export function debriefOf(snapshot: RunSnapshot, result: RunResult, mode: GameMode): Debrief {
  const { events, samples } = snapshot;
  const { scenario } = mode;
  const rows = fillRows(events, scenario);
  const stats = orderStats(events, result.endedAtMs, rows);
  const outs = markouts(rows, samples, result.endedAtMs, scenario);
  const twoSidedShare = result.endedAtMs === 0 ? 0 : stats.twoSidedMs / result.endedAtMs;
  const largestPosition = samples.reduce((m, s) => Math.max(m, Math.abs(s.position)), 0);
  return {
    result,
    rows,
    stats,
    drawdownMinor: maxDrawdown(samples, scenario),
    largestPosition,
    twoSidedShare,
    averageMarkoutTicks: outs.length === 0 ? null : outs.reduce((n, o) => n + o.edgeTicks, 0) / outs.length,
    markoutCount: outs.length,
    doNothingPnlMinor: doNothingPnl(mode, result),
    lesson: mainLesson({ gaps: gapFills(rows, samples, scenario), stats, outs, twoSidedShare, largestPosition, max: scenario.portfolio.maxAbsInventory, events, samples, scenario }),
  };
}

interface LessonInput {
  readonly gaps: readonly FillRow[];
  readonly stats: OrderStats;
  readonly outs: readonly Markout[];
  readonly twoSidedShare: number;
  readonly largestPosition: number;
  readonly max: number;
  readonly events: readonly DomainEvent[];
  readonly samples: readonly MarketSample[];
  readonly scenario: ScenarioDefinition;
}

const BAD_MARKOUT_TICKS = -3;

/** One thing to improve, chosen by fixed rules and always tied to recorded events. */
function mainLesson({ gaps, stats, outs, twoSidedShare, largestPosition, max, events, samples, scenario }: LessonInput): string {
  if (stats.placed === 0) {
    return stats.rejected > 0
      ? `Nothing traded because none of your ${stats.rejected} orders was accepted. The event log gives the reason for each.`
      : 'Nothing traded because you placed no orders. Place a buy and a sell price to give other traders something to accept.';
  }
  if (stats.quantityFilled === 0) {
    const distances = events.flatMap((e) => {
      if (e.type !== 'order_accepted' || e.order.kind !== 'limit') return [];
      const s = sampleAt(samples, e.at);
      return s === undefined ? [] : [{ id: e.order.id, seq: e.seq, gap: Math.abs(e.order.priceTicks - markOf(s, scenario)) }];
    });
    const closest = distances.reduce<(typeof distances)[number] | null>((m, g) => (m === null || g.gap < m.gap ? g : m), null);
    const distance = closest === null ? '' : ` Your closest order, ${closest.id} (event ${closest.seq}), was ${closest.gap} ticks from the public price when you placed it.`;
    return `Nothing traded: nobody accepted your prices while your orders were open.${distance} Prices closer to the market, or kept open longer, are more likely to fill.`;
  }
  const gap = gaps[0];
  if (gap !== undefined) {
    return `${gaps.length} of your fills happened ${GAP_TICKS} ticks or more away from the public price, for example event ${gap.eventSeq}, order ${gap.orderId}: ${gap.side === 'buy' ? 'bought' : 'sold'} at ${gap.priceTicks} ticks. The simulated traders accept any price when few orders are open, which real traders would not do. Treat that profit as a gap in this simulation, not as a good quote, and try again closer to the midpoint.`;
  }
  const quoteMore = `You had both a buy and a sell order open for ${Math.round(twoSidedShare * 100)}% of the session. Quoting both sides more of the time gives you more chances to earn the spread.`;
  // With so little quoting, one bad fill is not the main point.
  if (twoSidedShare < 0.25) return quoteMore;
  const worst = outs.reduce<Markout | null>((m, o) => (m === null || o.edgeTicks < m.edgeTicks ? o : m), null);
  if (worst !== null && worst.edgeTicks <= BAD_MARKOUT_TICKS) {
    const { row, laterTicks, edgeTicks } = worst;
    return `At ${clockText(row.at)} you ${row.side === 'buy' ? 'bought' : 'sold'} ${row.quantity} at ${row.priceTicks} ticks (event ${row.eventSeq}, order ${row.orderId}). Ten seconds later the public price was ${laterTicks}, ${-edgeTicks} ticks against you. Moving or canceling quotes when the market moves away limits fills like this. It does not prove the other trader knew more than you.`;
  }
  if (twoSidedShare < 0.5) return quoteMore;
  if (largestPosition >= Math.ceil(max * 0.8)) return `Your position reached ${largestPosition} units, close to the limit of ${max}. Lower prices when you hold too much, and higher ones when you hold too little, help bring it back.`;
  return 'No clear mistake stands out: you quoted both sides most of the time, stayed away from the position limit, and no fill was followed by a move of 3 ticks or more against you.';
}
