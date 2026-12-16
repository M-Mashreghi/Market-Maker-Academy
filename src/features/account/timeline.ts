/** Event log text (TASK-2.6.1, 2.6.3). Every line comes from one player-visible event or one public price change. */
import type { MarketSample } from '../../app/adapter';
import type { DomainEvent, ScenarioDefinition } from '../../core/types';
import { fillRows } from './account';

export interface TimelineItem {
  readonly key: string;
  readonly at: number;
  /** Event number, or null for a public trade between other traders (only its price is public). */
  readonly seq: number | null;
  readonly who: 'You' | 'Other traders' | 'Market';
  readonly text: string;
}

const units = (n: number) => `${n} ${n === 1 ? 'unit' : 'units'}`;

/** Oldest first; a public trade by others sorts before the player's events of the same moment. */
export function timeline(events: readonly DomainEvent[], samples: readonly MarketSample[], scenario: ScenarioDefinition): readonly TimelineItem[] {
  const fills = new Map(fillRows(events, scenario).map((r) => [r.eventSeq, r]));
  const items: TimelineItem[] = samples.flatMap((s, i) =>
    s.othersTradeTicks === null ? [] : [{ key: `trade-${i}`, at: s.at, seq: null, who: 'Other traders' as const, text: `traded with each other at ${s.othersTradeTicks} ticks.` }],
  );
  for (const e of events) {
    const base = { key: `event-${e.seq}`, at: e.at, seq: e.seq };
    switch (e.type) {
      case 'run_started':
        items.push({ ...base, who: 'Market', text: 'session opened.' });
        break;
      case 'order_accepted': {
        const o = e.order;
        items.push({ ...base, who: 'You', text: `You placed order ${o.id}: ${o.side} ${units(o.quantity)} ${o.kind === 'limit' ? `at ${o.priceTicks} ticks` : 'at the market price'}.` });
        break;
      }
      case 'order_rejected':
        items.push({ ...base, who: 'You', text: `Your order was rejected. ${e.rejection.message}` });
        break;
      case 'order_canceled':
        items.push({ ...base, who: 'You', text: `Your order ${e.orderId} was canceled.` });
        break;
      case 'order_expired':
        items.push({ ...base, who: 'You', text: `Your order ${e.orderId} expired with ${units(e.unfilled)} unfilled.` });
        break;
      case 'fill': {
        const r = fills.get(e.seq);
        if (r !== undefined) items.push({ ...base, who: 'You', text: `You ${r.side === 'buy' ? 'bought' : 'sold'} ${units(r.quantity)} at ${r.priceTicks} ticks (order ${r.orderId}).` });
        break;
      }
      case 'news':
        items.push({ ...base, who: 'Market', text: `news: ${e.headline}` });
        break;
      case 'run_finished':
        items.push({ ...base, who: 'Market', text: `session ended. Final price: ${e.markTicks} ticks.` });
        break;
      case 'fair_value_update':
        // Private: the player view never contains it, and it must never be shown.
        break;
    }
  }
  return items.sort((a, b) => a.at - b.at || (a.seq ?? -1) - (b.seq ?? -1));
}
