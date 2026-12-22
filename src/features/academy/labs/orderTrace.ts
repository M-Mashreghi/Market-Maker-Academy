/**
 * Trace one order through a small fixed book with the real matching engine
 * (src/core/orderbook): best price first, then arrival time, each trade at
 * the resting order's price. A market remainder expires; a limit remainder
 * rests in the book and can be cancelled.
 */
import { acceptOrder, DEFAULT_INSTRUMENT_RULES, validateOrderRequest } from '../../../core/domain/orders';
import { unwrap } from '../../../core/domain/result';
import { eventSeq, orderId, actorId, virtualTimeMs } from '../../../core/domain/units';
import { cancelOrder, EMPTY_BOOK, submitOrder, type OrderBook } from '../../../core/orderbook/book';

export interface TraceLevel {
  readonly priceTicks: number;
  readonly quantity: number;
}

export interface RestingOrder {
  readonly owner: string;
  readonly side: 'buy' | 'sell';
  readonly priceTicks: number;
  readonly quantity: number;
}

/** The levels book: three price levels on each side around 10,000 ticks. */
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

const levelOrders = (): RestingOrder[] => [
  ...LESSON_BOOK.bids.map((l) => ({ owner: 'Other traders', side: 'buy' as const, ...l })),
  ...LESSON_BOOK.asks.map((l) => ({ owner: 'Other traders', side: 'sell' as const, ...l })),
];

/**
 * The queue book: at the best ask, three sellers wait at the same price in
 * arrival order. `youFirst` moves your order to the front of that queue.
 */
export function queueOrders(youFirst: boolean): RestingOrder[] {
  const a: RestingOrder = { owner: 'Trader A', side: 'sell', priceTicks: 10_002, quantity: 2 };
  const you: RestingOrder = { owner: 'You', side: 'sell', priceTicks: 10_002, quantity: 2 };
  const b: RestingOrder = { owner: 'Trader B', side: 'sell', priceTicks: 10_002, quantity: 3 };
  return [
    { owner: 'Trader D', side: 'buy', priceTicks: 9_998, quantity: 3 },
    { owner: 'Trader E', side: 'buy', priceTicks: 9_997, quantity: 4 },
    ...(youFirst ? [you, a, b] : [a, you, b]),
    { owner: 'Trader C', side: 'sell', priceTicks: 10_003, quantity: 4 },
  ];
}

export interface TraceFill {
  readonly priceTicks: number;
  readonly quantity: number;
  readonly owner: string;
}

export interface BookRow {
  readonly side: 'buy' | 'sell';
  readonly priceTicks: number;
  readonly quantity: number;
  readonly owners: readonly string[];
}

export interface OrderTrace {
  readonly fills: readonly TraceFill[];
  readonly filled: number;
  /** Market-order remainder that expired. */
  readonly expired: number;
  /** Limit-order remainder now resting in the book. */
  readonly rested: number;
  /** Sum of price times quantity, in ticks. */
  readonly totalTicks: number;
  /** Best price on the side the order trades against, before the order. */
  readonly bestTicks: number;
  readonly before: readonly BookRow[];
  readonly after: readonly BookRow[];
  /** The book after cancelling the resting remainder (equal to `after` when nothing rests). */
  readonly afterCancel: readonly BookRow[];
}

export interface TraceRequest {
  readonly side: 'buy' | 'sell';
  readonly quantity: number;
  /** Absent: a market order. */
  readonly limitTicks?: number;
}

function rows(book: OrderBook, names: ReadonlyMap<string, string>): BookRow[] {
  const map = (side: 'buy' | 'sell') => (levels: OrderBook['bids']) =>
    levels.map((l) => ({
      side,
      priceTicks: l.priceTicks as number,
      quantity: l.orders.reduce((n, o) => n + o.remaining, 0),
      owners: l.orders.map((o) => `${names.get(o.id as string) ?? 'You'} ${o.remaining}`),
    }));
  return [...map('sell')(book.asks).reverse(), ...map('buy')(book.bids)];
}

export function traceOrder(request: TraceRequest, resting: readonly RestingOrder[] = levelOrders()): OrderTrace {
  let seq = 0;
  const accept = (raw: Record<string, unknown>) => {
    seq += 1;
    return acceptOrder(unwrap(validateOrderRequest(DEFAULT_INSTRUMENT_RULES, raw)), unwrap(eventSeq(seq)), unwrap(virtualTimeMs(0)));
  };
  const names = new Map<string, string>();
  let book: OrderBook = EMPTY_BOOK;
  resting.forEach((r, i) => {
    const id = `resting-${i}`;
    names.set(id, r.owner);
    book = unwrap(submitOrder(book, accept({ kind: 'limit', id, actorId: `maker-${i}`, side: r.side, priceTicks: r.priceTicks, quantity: r.quantity }))).book;
  });
  const before = rows(book, names);
  const order =
    request.limitTicks === undefined
      ? { kind: 'market', id: 'incoming', actorId: 'customer', side: request.side, quantity: request.quantity }
      : { kind: 'limit', id: 'incoming', actorId: 'customer', side: request.side, priceTicks: request.limitTicks, quantity: request.quantity };
  names.set('incoming', 'New order');
  const out = unwrap(submitOrder(book, accept(order)));
  const fills = out.executions.map((e) => ({ priceTicks: e.priceTicks as number, quantity: e.quantity as number, owner: names.get(e.makerOrderId as string) ?? '' }));
  const afterCancel = out.restedQuantity > 0 ? unwrap(cancelOrder(out.book, unwrap(orderId('incoming')), unwrap(actorId('customer')))).book : out.book;
  const best = (request.side === 'buy' ? before.filter((r) => r.side === 'sell').at(-1) : before.find((r) => r.side === 'buy'))?.priceTicks ?? 0;
  return {
    fills,
    filled: fills.reduce((n, f) => n + f.quantity, 0),
    expired: out.expiredQuantity,
    rested: out.restedQuantity,
    totalTicks: fills.reduce((n, f) => n + f.priceTicks * f.quantity, 0),
    bestTicks: best,
    before,
    after: rows(out.book, names),
    afterCancel: rows(afterCancel, names),
  };
}

/** Market order through the levels book (kept for the L02 and L03 examples). */
export function traceMarketOrder(side: 'buy' | 'sell', quantity: number): OrderTrace {
  return traceOrder({ side, quantity });
}
