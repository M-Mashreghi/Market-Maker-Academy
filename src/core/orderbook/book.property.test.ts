/**
 * Seeded property-based tests for the order book (TASK-1.9.2).
 *
 * Random traces of limit, market and cancel commands run against the real
 * book and against a deliberately naive reference model. After every step the
 * structural invariants, the reference model and quantity conservation must
 * agree. Every failure message names the trace seed and step for reproduction:
 * rerun with `deriveStream('book-prop-v1', 'trace/<n>')`.
 */
import { describe, expect, it } from 'vitest';
import { acceptOrder, validateOrderRequest, DEFAULT_INSTRUMENT_RULES } from '../domain/orders';
import { unwrap } from '../domain/result';
import { eventSeq, virtualTimeMs } from '../domain/units';
import { deriveStream, nextIntBelow, type PrngState } from '../engine/prng';
import type { ActorId, OrderId, Side } from '../types';
import { cancelOrder, checkBookInvariants, EMPTY_BOOK, submitOrder, type Execution, type OrderBook } from './book';

const TRACES = 200;
const STEPS = 150;
const ACTORS = ['a', 'b', 'c'] as const;

interface ModelOrder {
  readonly id: string;
  readonly actor: string;
  readonly side: Side;
  readonly price: number;
  remaining: number;
  readonly seq: number;
}

/** Naive reference: one flat list, sorted on demand. */
class ReferenceBook {
  orders: ModelOrder[] = [];

  submit(o: { id: string; actor: string; side: Side; kind: 'limit' | 'market'; price: number; qty: number; seq: number }) {
    if (this.orders.some((r) => r.id === o.id)) return { rejected: 'DUPLICATE_ORDER_ID' as const };
    const crosses = (r: ModelOrder) => r.side !== o.side && (o.kind === 'market' || (o.side === 'buy' ? o.price >= r.price : o.price <= r.price));
    const queue = this.orders.filter(crosses).sort((x, y) => (o.side === 'buy' ? x.price - y.price : y.price - x.price) || x.seq - y.seq);
    let left = o.qty;
    const fills: { maker: string; price: number; qty: number }[] = [];
    for (const r of queue) {
      if (left === 0) break;
      if (r.actor === o.actor) return { rejected: 'SELF_TRADE' as const };
      const q = Math.min(left, r.remaining);
      fills.push({ maker: r.id, price: r.price, qty: q });
      left -= q;
    }
    for (const f of fills) {
      const r = this.orders.find((x) => x.id === f.maker) as ModelOrder;
      r.remaining -= f.qty;
    }
    this.orders = this.orders.filter((r) => r.remaining > 0);
    if (left > 0 && o.kind === 'limit') this.orders.push({ id: o.id, actor: o.actor, side: o.side, price: o.price, remaining: left, seq: o.seq });
    return { fills, rested: o.kind === 'limit' ? left : 0, expired: o.kind === 'market' ? left : 0 };
  }

  cancel(id: string, actor: string) {
    const r = this.orders.find((x) => x.id === id);
    if (r === undefined) return { rejected: 'UNKNOWN_ORDER' as const };
    if (r.actor !== actor) return { rejected: 'NOT_ORDER_OWNER' as const };
    this.orders = this.orders.filter((x) => x.id !== id);
    return { canceled: r.remaining };
  }

  snapshot(): string[] {
    return [...this.orders]
      .sort((x, y) => (x.side === y.side ? (x.side === 'buy' ? y.price - x.price : x.price - y.price) || x.seq - y.seq : x.side === 'buy' ? -1 : 1))
      .map((r) => `${r.side}:${r.price}:${r.id}:${r.remaining}`);
  }
}

function snapshot(book: OrderBook): string[] {
  return [...book.bids, ...book.asks].flatMap((level) => level.orders.map((o) => `${o.side}:${o.priceTicks}:${o.id}:${o.remaining}`));
}

const coverage = { fills: 0, selfTrade: 0, duplicate: 0, cancels: 0, partialRests: 0, expired: 0 };

function runTrace(trace: number): void {
  let rng: PrngState = unwrap(deriveStream('book-prop-v1', `trace/${trace}`));
  const draw = (bound: number) => {
    const d = nextIntBelow(rng, bound);
    rng = d.state;
    return d.value;
  };
  let book: OrderBook = EMPTY_BOOK;
  const model = new ReferenceBook();
  const canceled = new Set<string>();
  let seq = 0;
  let accepted = 0;
  let executed = 0;
  let canceledQty = 0;
  let expiredQty = 0;

  for (let step = 0; step < STEPS; step += 1) {
    const where = `trace ${trace} (seed book-prop-v1/trace/${trace}), step ${step}`;
    const actor = ACTORS[draw(ACTORS.length)] as string;
    const roll = draw(100);
    if (roll < 25) {
      const resting = model.orders;
      const id = draw(4) === 0 || resting.length === 0 ? `o${draw(seq + 1)}` : (resting[draw(resting.length)] as ModelOrder).id;
      const expected = model.cancel(id, actor);
      const actual = cancelOrder(book, id as OrderId, actor as ActorId);
      if ('rejected' in expected) {
        expect(actual.ok ? 'ok' : actual.rejection.code, where).toBe(expected.rejected);
      } else {
        expect(actual.ok, where).toBe(true);
        coverage.cancels += 1;
        if (actual.ok) {
          expect(actual.value.canceledQuantity, where).toBe(expected.canceled);
          book = actual.value.book;
          canceled.add(id);
          canceledQty += expected.canceled;
        }
      }
    } else {
      const kind = roll < 85 ? 'limit' : 'market';
      const side: Side = draw(2) === 0 ? 'buy' : 'sell';
      const reuse = draw(20) === 0 && model.orders.length > 0;
      seq += 1;
      const id = reuse ? (model.orders[0] as ModelOrder).id : `o${seq}`;
      const price = 95 + draw(11);
      const qty = 1 + draw(6);
      const spec = unwrap(validateOrderRequest(DEFAULT_INSTRUMENT_RULES, { kind, id, actorId: actor, side, quantity: qty, ...(kind === 'limit' ? { priceTicks: price } : {}) }));
      const expected = model.submit({ id, actor, side, kind, price, qty, seq });
      const actual = submitOrder(book, acceptOrder(spec, unwrap(eventSeq(seq)), unwrap(virtualTimeMs(step))));
      if ('rejected' in expected) {
        expect(actual.ok ? 'ok' : actual.rejection.code, where).toBe(expected.rejected);
        if (expected.rejected === 'SELF_TRADE') coverage.selfTrade += 1;
        else coverage.duplicate += 1;
      } else {
        expect(actual.ok, where).toBe(true);
        if (!actual.ok) return;
        coverage.fills += actual.value.executions.length;
        if (actual.value.executions.length > 0 && actual.value.restedQuantity > 0) coverage.partialRests += 1;
        if (actual.value.expiredQuantity > 0) coverage.expired += 1;
        const executions: readonly Execution[] = actual.value.executions;
        expect(
          executions.map((e) => ({ maker: e.makerOrderId, price: e.priceTicks, qty: e.quantity })),
          where,
        ).toEqual(expected.fills);
        for (const e of executions) {
          expect(canceled.has(e.makerOrderId), `${where}: canceled order ${e.makerOrderId} filled`).toBe(false);
          if (kind === 'limit') expect(side === 'buy' ? e.priceTicks <= price : e.priceTicks >= price, `${where}: trade outside limit`).toBe(true);
        }
        expect(actual.value.restedQuantity, where).toBe(expected.rested);
        expect(actual.value.expiredQuantity, where).toBe(expected.expired);
        book = actual.value.book;
        accepted += qty;
        executed += executions.reduce((sum, e) => sum + e.quantity, 0);
        expiredQty += expected.expired;
      }
    }
    expect(checkBookInvariants(book), where).toEqual([]);
    expect(snapshot(book), where).toEqual(model.snapshot());
    // Every accepted unit is resting, traded (counted once per side), canceled or expired.
    const resting = model.orders.reduce((sum, o) => sum + o.remaining, 0);
    expect(resting + 2 * executed + canceledQty + expiredQty, `${where}: quantity not conserved`).toBe(accepted);
  }
}

describe('order book properties (seeded random traces)', () => {
  it(`${TRACES} traces x ${STEPS} steps match a naive reference book and conserve quantity`, () => {
    for (let trace = 0; trace < TRACES; trace += 1) runTrace(trace);
    // The generator must actually reach every interesting path.
    for (const [path, count] of Object.entries(coverage)) expect(count, `coverage of ${path}`).toBeGreaterThan(50);
  }, 60_000);
});
