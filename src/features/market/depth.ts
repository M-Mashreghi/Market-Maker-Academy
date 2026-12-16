/** Depth table model (TASK-2.4.2, 2.4.3). Pure: derived only from the player's public view. */
import type { BookLevel, PublicRunView, Side } from '../../core/types';

export interface DepthRow {
  readonly priceTicks: number;
  /** Total resting quantity at this price, exactly as the engine reports it (includes the player's own). */
  readonly quantity: number;
  readonly orderCount: number;
  /** How much of `quantity` belongs to the player. */
  readonly mine: number;
  readonly isBest: boolean;
  /** Bar length as a share of the largest level shown on either side, 0 to 1. */
  readonly share: number;
}

export interface Depth {
  readonly bids: readonly DepthRow[];
  readonly asks: readonly DepthRow[];
}

export function depthOf(view: PublicRunView): Depth {
  const largest = [...view.bids, ...view.asks].reduce((m, l) => Math.max(m, l.quantity), 1);
  const rows = (levels: readonly BookLevel[], side: Side): DepthRow[] =>
    levels.map((level, i) => ({
      priceTicks: level.priceTicks,
      quantity: level.quantity,
      orderCount: level.orderCount,
      mine: view.myOrders.reduce((n, o) => (o.kind === 'limit' && o.side === side && o.priceTicks === level.priceTicks ? n + o.remaining : n), 0),
      isBest: i === 0,
      share: level.quantity / largest,
    }));
  return { bids: rows(view.bids, 'buy'), asks: rows(view.asks, 'sell') };
}

function sideText(rows: readonly DepthRow[], name: 'bid' | 'ask', none: string): string {
  const best = rows[0];
  if (best === undefined) return none;
  const whose = best.mine === 0 ? '' : best.mine === best.quantity ? ', all yours' : `, ${best.mine} of them yours`;
  return `Best ${name} ${best.priceTicks} ticks for ${best.quantity} ${best.quantity === 1 ? 'unit' : 'units'}${whose}.`;
}

/** The depth table in two or three plain sentences. */
export function summarizeDepth({ bids, asks }: Depth): string {
  const parts = [sideText(bids, 'bid', 'No buy orders.'), sideText(asks, 'ask', 'No sell orders.')];
  if (bids[0] !== undefined && asks[0] !== undefined) parts.push(`The spread is ${asks[0].priceTicks - bids[0].priceTicks} ticks.`);
  return parts.join(' ');
}
