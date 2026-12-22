/**
 * Trace one market order through a small fixed book with the real matching
 * engine (src/core/orderbook): best price first, then time, each trade at the
 * resting order's price, and an unfilled remainder that expires.
 */
import { acceptOrder, DEFAULT_INSTRUMENT_RULES, validateOrderRequest } from '../../../core/domain/orders';
import { unwrap } from '../../../core/domain/result';
import { eventSeq, virtualTimeMs } from '../../../core/domain/units';
import { EMPTY_BOOK, submitOrder, type OrderBook } from '../../../core/orderbook/book';

export interface TraceLevel {
  readonly priceTicks: number;
  readonly quantity: number;
}

/** The lesson book: three price levels on each side around 10,000 ticks. */
export const LESSON_BOOK: { readonly bids: readonly TraceLevel[]; readonly asks: readonly TraceLevel[] } = {
  bids: [
    { priceTicks: 9_998, quantity: 3 },
    { priceTicks: 9_997, quantity: 4 },
    { priceTicks: 9_995, quantity: 5 },
  ],
  asks: [
    { priceTicks: 10_002, quantity: 3 },
    { priceTicks: 10_003, quantity: 4 },
    { priceTicks: 10_005, quantity: 5 },
  ],
};

export interface TraceFill {
  readonly priceTicks: number;
  readonly quantity: number;
}

export interface OrderTrace {
  readonly fills: readonly TraceFill[];
  readonly filled: number;
  readonly expired: number;
  /** Sum of price times quantity, in ticks. */
  readonly totalTicks: number;
  /** Best price on the side the order trades against, before the order. */
  readonly bestTicks: number;
}

let seq = 0;
function order(raw: Record<string, unknown>) {
  seq += 1;
  return acceptOrder(unwrap(validateOrderRequest(DEFAULT_INSTRUMENT_RULES, raw)), unwrap(eventSeq(seq)), unwrap(virtualTimeMs(0)));
}

export function traceMarketOrder(side: 'buy' | 'sell', quantity: number, levels = LESSON_BOOK): OrderTrace {
  let book: OrderBook = EMPTY_BOOK;
  const rest = (restSide: 'buy' | 'sell', list: readonly TraceLevel[]) => {
    list.forEach((l, i) => {
      book = unwrap(submitOrder(book, order({ kind: 'limit', id: `${restSide}-${i}`, actorId: `maker-${restSide}-${i}`, side: restSide, priceTicks: l.priceTicks, quantity: l.quantity }))).book;
    });
  };
  rest('buy', levels.bids);
  rest('sell', levels.asks);
  const out = unwrap(submitOrder(book, order({ kind: 'market', id: 'customer', actorId: 'customer', side, quantity })));
  const fills = out.executions.map((e) => ({ priceTicks: e.priceTicks as number, quantity: e.quantity as number }));
  const opposite = side === 'buy' ? levels.asks : levels.bids;
  return {
    fills,
    filled: fills.reduce((n, f) => n + f.quantity, 0),
    expired: out.expiredQuantity,
    totalTicks: fills.reduce((n, f) => n + f.priceTicks * f.quantity, 0),
    bestTicks: opposite[0]?.priceTicks ?? 0,
  };
}
