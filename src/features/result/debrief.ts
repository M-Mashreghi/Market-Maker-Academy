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
import type { ScenarioChapter } from '../../content/scenarios';

export const MARKOUT_MS = 10_000;

/** Largest fall of equity from an earlier peak, in minor units (zero or more). */
export function maxDrawdown(samples: readonly MarketSample[], scenario: ScenarioDefinition): number {
  let peak = -Infinity;
  let worst = 0;
  for (const s of samples) {
    const equity = s.cashMinor + s.position * s.markTicks * scenario.asset.tickValueMinor;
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
export function markouts(rows: readonly FillRow[], samples: readonly MarketSample[], endMs: number): readonly Markout[] {
  return rows.flatMap((row) => {
    const later = row.at + MARKOUT_MS <= endMs ? sampleAt(samples, row.at + MARKOUT_MS) : undefined;
    if (later === undefined) return [];
    const laterTicks = later.markTicks;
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
  readonly pnlSources: PnlSources;
  readonly newsMoments: readonly NewsMoment[];
  readonly queueLosses: readonly QueueLoss[];
  readonly delay: DelaySummary | null;
  /** Per-chapter results when the scenario has chapters (TASK-4.6); empty otherwise. */
  readonly chapters: readonly ChapterResult[];
}

export interface ChapterResult {
  readonly title: string;
  readonly fromMs: number;
  readonly toMs: number;
  readonly fills: number;
  readonly unitsTraded: number;
  /** Change of equity (cash plus position at the public mark) over the chapter; chapters add up to the run's profit or loss exactly. */
  readonly pnlMinor: number;
  /** Average 10-second markout of the chapter's fills, in ticks; null when none can be measured. */
  readonly averageMarkoutTicks: number | null;
  readonly largestPosition: number;
}

/** Equity after everything that happened up to and including `at`. */
function equityAt(samples: readonly MarketSample[], at: number, tick: number): number {
  let found = samples[0];
  for (const s of samples) {
    if (s.at > at) break;
    found = s;
  }
  return found === undefined ? 0 : found.cashMinor + found.position * found.markTicks * tick;
}

export function chapterResults(chapters: readonly ScenarioChapter[], samples: readonly MarketSample[], rows: readonly FillRow[], outs: readonly Markout[], result: RunResult, scenario: ScenarioDefinition): ChapterResult[] {
  const tick = scenario.asset.tickValueMinor;
  const start = samples[0] === undefined ? 0 : samples[0].cashMinor + samples[0].position * samples[0].markTicks * tick;
  let before = 0;
  return chapters.map((c, i) => {
    const last = i === chapters.length - 1;
    const toMs = last ? result.endedAtMs : Math.min((chapters[i + 1] as ScenarioChapter).fromMs, result.endedAtMs);
    const inside = (at: number) => at >= c.fromMs && (last ? at <= toMs : at < toMs);
    const mine = rows.filter((r) => inside(r.at));
    const marks = outs.filter((o) => inside(o.row.at));
    const positions = samples.filter((s) => inside(s.at)).map((s) => Math.abs(s.position));
    // The last chapter closes on the engine's own result, so the chapters add up to it exactly.
    const upTo = last ? (result.valuation.pnlMinor as number) : equityAt(samples, toMs - 1, tick) - start;
    const pnlMinor = upTo - before;
    before = upTo;
    return {
      title: c.title,
      fromMs: c.fromMs,
      toMs,
      fills: mine.length,
      unitsTraded: mine.reduce((n, r) => n + r.quantity, 0),
      pnlMinor,
      averageMarkoutTicks: marks.length === 0 ? null : marks.reduce((n, o) => n + o.edgeTicks, 0) / marks.length,
      largestPosition: positions.length === 0 ? 0 : Math.max(...positions),
    };
  });
}

/** What the simulated command delay cost the player (TASK-4.5.2); null when commands act at once. */
export interface DelaySummary {
  readonly latencyMs: number;
  readonly sent: number;
  /** Fills of an order while a cancel for it was already on its way. */
  readonly fillsWhileCanceling: readonly FillRow[];
  /** Cancels that arrived after the order had already been filled in full. */
  readonly lateCancels: number;
  /** Commands that would have arrived after the session ended. */
  readonly dropped: number;
}

export function delaySummary(snapshot: RunSnapshot, rows: readonly FillRow[]): DelaySummary | null {
  if (snapshot.latencyMs === 0) return null;
  const cancels = snapshot.delivered.flatMap((d) => (d.action.kind === 'cancel' ? [{ orderId: d.action.orderId as string, sentAt: d.sentAt, dueAt: d.dueAt, rejected: d.rejection !== null }] : []));
  return {
    latencyMs: snapshot.latencyMs,
    sent: snapshot.delivered.length + snapshot.pending.length + snapshot.dropped.length,
    fillsWhileCanceling: rows.filter((r) => cancels.some((c) => c.orderId === r.orderId && r.at >= c.sentAt && r.at <= c.dueAt)),
    lateCancels: cancels.filter((c) => c.rejected).length,
    dropped: snapshot.dropped.length,
  };
}

/**
 * A trade between other traders at a price where the player's order was
 * already resting (TASK-4.5.1). Price-time priority gave it to an order ahead
 * of the player's in the queue. Built from public data only: the player's own
 * events and the public last trade price.
 */
export interface QueueLoss {
  readonly at: number;
  readonly priceTicks: number;
  readonly side: 'buy' | 'sell';
  readonly orderId: string;
  /** The event that accepted the player's waiting order. */
  readonly acceptedSeq: number;
}

export function queueLosses(events: readonly DomainEvent[], samples: readonly MarketSample[], rows: readonly FillRow[]): QueueLoss[] {
  const open = new Map<string, { side: 'buy' | 'sell'; priceTicks: number; remaining: number; at: number; seq: number }>();
  const fills = new Map(rows.map((r) => [r.eventSeq, r]));
  const out: QueueLoss[] = [];
  let i = 0;
  for (const sample of samples) {
    for (; i < events.length && (events[i] as DomainEvent).at <= sample.at; i += 1) {
      const e = events[i] as DomainEvent;
      if (e.type === 'order_accepted' && e.order.kind === 'limit') open.set(e.order.id, { side: e.order.side, priceTicks: e.order.priceTicks, remaining: e.order.quantity, at: e.at, seq: e.seq });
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
    const price = sample.othersTradeTicks;
    if (price === null) continue;
    for (const [orderId, o] of open) {
      if (o.priceTicks === price && o.at < sample.at) {
        out.push({ at: sample.at, priceTicks: price, side: o.side, orderId, acceptedSeq: o.seq });
        break;
      }
    }
  }
  return out;
}

/**
 * Where profit or loss came from (TASK-4.3.4). `spreadMinor` is what fills
 * earned against the last public price recorded before each fill;
 * `inventoryMinor` is everything else apart from fees: the change in value of
 * units held while the price moved, starting units included. The three add
 * up to the result's profit or loss exactly.
 */
export interface PnlSources {
  readonly spreadMinor: number;
  readonly inventoryMinor: number;
  readonly feesMinor: number;
}

export function pnlSources(rows: readonly FillRow[], samples: readonly MarketSample[], result: RunResult, scenario: ScenarioDefinition): PnlSources {
  const tick = scenario.asset.tickValueMinor;
  const spreadMinor = rows.reduce((n, r) => {
    const before = sampleBefore(samples, r.at) ?? samples[0];
    const mark = before?.markTicks ?? scenario.asset.initialMidTicks;
    return n + (r.side === 'buy' ? mark - r.priceTicks : r.priceTicks - mark) * r.quantity * tick;
  }, 0);
  const feesMinor = result.totalFeesMinor as number;
  return { spreadMinor, inventoryMinor: (result.valuation.pnlMinor as number) - spreadMinor + feesMinor, feesMinor };
}

/** The last sample strictly before `at`. */
function sampleBefore(samples: readonly MarketSample[], at: number): MarketSample | undefined {
  let found: MarketSample | undefined;
  for (const s of samples) {
    if (s.at >= at) break;
    found = s;
  }
  return found;
}

/** A public headline with the player's position then and the public price 10 seconds later. */
export interface NewsMoment {
  readonly eventSeq: number;
  readonly at: number;
  readonly headline: string;
  readonly position: number;
  readonly markBefore: number;
  readonly markLater: number | null;
}

export function newsMoments(events: readonly DomainEvent[], samples: readonly MarketSample[], endMs: number): NewsMoment[] {
  return events.flatMap((e) => {
    if (e.type !== 'news') return [];
    const before = sampleBefore(samples, e.at + 1) ?? samples[0];
    const later = e.at + MARKOUT_MS <= endMs ? sampleAt(samples, e.at + MARKOUT_MS) : undefined;
    return [{ eventSeq: e.seq, at: e.at, headline: e.headline, position: before?.position ?? 0, markBefore: sampleBefore(samples, e.at)?.markTicks ?? before?.markTicks ?? 0, markLater: later?.markTicks ?? null }];
  });
}

export function debriefOf(snapshot: RunSnapshot, result: RunResult, mode: GameMode): Debrief {
  const { events, samples } = snapshot;
  const { scenario } = mode;
  const rows = fillRows(events, scenario);
  const stats = orderStats(events, result.endedAtMs, rows);
  const outs = markouts(rows, samples, result.endedAtMs);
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
    lesson: mainLesson({ stats, outs, twoSidedShare, largestPosition, max: scenario.portfolio.maxAbsInventory, events, samples }),
    pnlSources: pnlSources(rows, samples, result, scenario),
    newsMoments: newsMoments(events, samples, result.endedAtMs),
    queueLosses: queueLosses(events, samples, rows),
    delay: delaySummary(snapshot, rows),
    chapters: chapterResults(mode.chapters, samples, rows, outs, result, scenario),
  };
}

interface LessonInput {
  readonly stats: OrderStats;
  readonly outs: readonly Markout[];
  readonly twoSidedShare: number;
  readonly largestPosition: number;
  readonly max: number;
  readonly events: readonly DomainEvent[];
  readonly samples: readonly MarketSample[];
}

const BAD_MARKOUT_TICKS = -3;

/** One thing to improve, chosen by fixed rules and always tied to recorded events. */
function mainLesson({ stats, outs, twoSidedShare, largestPosition, max, events, samples }: LessonInput): string {
  if (stats.placed === 0) {
    return stats.rejected > 0
      ? `Nothing traded because none of your ${stats.rejected} orders was accepted. The event log gives the reason for each.`
      : 'Nothing traded because you placed no orders. Place a buy and a sell price to give other traders something to accept.';
  }
  if (stats.quantityFilled === 0) {
    const distances = events.flatMap((e) => {
      if (e.type !== 'order_accepted' || e.order.kind !== 'limit') return [];
      const s = sampleAt(samples, e.at);
      return s === undefined ? [] : [{ id: e.order.id, seq: e.seq, gap: Math.abs(e.order.priceTicks - s.markTicks) }];
    });
    const closest = distances.reduce<(typeof distances)[number] | null>((m, g) => (m === null || g.gap < m.gap ? g : m), null);
    const distance = closest === null ? '' : ` Your closest order, ${closest.id} (event ${closest.seq}), was ${closest.gap} ticks from the public price when you placed it.`;
    return `Nothing traded: nobody accepted your prices while your orders were open.${distance} Prices closer to the market, or kept open longer, are more likely to fill.`;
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
