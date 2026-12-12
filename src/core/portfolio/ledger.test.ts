import { describe, expect, it } from 'vitest';
import accountingGolden from '../../../examples/fixtures/accounting-golden.json';
import accountingFeesShort from '../../../examples/fixtures/accounting-fees-short.json';
import { makeLimitOrder, makeMarketOrder } from '../domain/factories';
import { unwrap } from '../domain/result';
import { basisPoints, cashMinor, eventSeq, priceTicks, tickValueMinor, virtualTimeMs } from '../domain/units';
import { createPrng, nextIntBelow, type PrngState } from '../engine/prng';
import { EMPTY_BOOK, submitOrder, type OrderBook } from '../orderbook/book';
import type { ActorId, Fill, FillId, OrderId, PriceTicks, Quantity, Side, TickValueMinor } from '../types';
import { FEE_SINK_ACTOR_ID, ZERO_FEES, applyFill, computeFee, createLedger, fillFromExecution, openAccount, reconcile, valueAccount, type FeeSchedule, type Ledger } from './ledger';

const code = (r: { ok: boolean; rejection?: { code: string } }) => (r.ok ? 'ok' : r.rejection?.code);
const PLAYER = 'player' as ActorId;
const STREET = 'street' as ActorId;

let fillCounter = 0;
function fill(side: Side, quantity: number, price: number, takerFee = 0, makerFee = 0): Fill {
  fillCounter += 1;
  // The player is the taker; the street is the maker on the other side.
  return {
    id: `F${fillCounter}` as FillId,
    seq: unwrap(eventSeq(fillCounter)),
    at: unwrap(virtualTimeMs(fillCounter)),
    makerOrderId: `m${fillCounter}` as OrderId,
    takerOrderId: `t${fillCounter}` as OrderId,
    makerActorId: STREET,
    takerActorId: PLAYER,
    aggressorSide: side,
    priceTicks: price as PriceTicks,
    quantity: quantity as Quantity,
    makerFeeMinor: unwrap(cashMinor(makerFee)),
    takerFeeMinor: unwrap(cashMinor(takerFee)),
  };
}

function ledgerFor(tv: number, cash: number, inventory: number, mark: number): Ledger {
  let ledger = createLedger(unwrap(tickValueMinor(tv)));
  ledger = unwrap(openAccount(ledger, PLAYER, cash, inventory, unwrap(priceTicks(mark))));
  ledger = unwrap(openAccount(ledger, STREET, 10_000_000_000, 100_000, unwrap(priceTicks(mark))));
  return ledger;
}

describe('golden accounting fixtures', () => {
  it.each([
    ['accounting-golden (A001)', accountingGolden],
    ['accounting-fees-short (A002)', accountingFeesShort],
  ])('%s reconciles cash, inventory, equity and P&L', (_name, fixture) => {
    let ledger = ledgerFor(fixture.tickValueMinor, fixture.initial.cashMinor, fixture.initial.inventory, fixture.initial.markTicks);
    for (const f of fixture.fills) ledger = unwrap(applyFill(ledger, fill(f.side as Side, f.quantity, f.priceTicks, f.feeMinor)));
    const account = ledger.accounts[PLAYER];
    expect(account?.portfolio.cashMinor).toBe(fixture.expected.cashMinor);
    expect(account?.portfolio.position).toBe(fixture.expected.inventory);
    const value = unwrap(valueAccount(ledger, PLAYER, unwrap(priceTicks(fixture.finalMarkTicks))));
    expect(value.equityMinor).toBe(fixture.expected.equityMinor);
    expect(value.pnlMinor).toBe(fixture.expected.pnlMinor);
    // P&L classification identity: total = realized + unrealized - fees.
    expect(value.realizedPnlMinor + value.unrealizedPnlMinor - value.feesPaidMinor).toBe(value.pnlMinor);
    expect(reconcile(ledger)).toEqual([]);
  });

  it('A001 splits P&L into +100 realized and -100 unrealized', () => {
    let ledger = ledgerFor(1, 1_000_000, 0, 10_000);
    ledger = unwrap(applyFill(ledger, fill('buy', 2, 10_000)));
    ledger = unwrap(applyFill(ledger, fill('sell', 1, 10_100)));
    const value = unwrap(valueAccount(ledger, PLAYER, unwrap(priceTicks(9_900))));
    expect(value).toMatchObject({ realizedPnlMinor: 100, unrealizedPnlMinor: -100, feesPaidMinor: 0, pnlMinor: 0, equityMinor: 1_000_000 });
  });
});

describe('fees (ADR-0007: integer basis points, ceiling toward the payer)', () => {
  it.each([
    [10_000, 25, 25],
    [10_001, 25, 26],
    [1, 1, 1],
    [0, 50, 0],
    [399, 25, 1],
    [400, 25, 1],
    [401, 25, 2],
    [100_000_000_000_000, 10_000, 100_000_000_000_000],
    [99_999_999_999_999, 3, 30_000_000_000],
  ])('fee on %d at %d bps is %d', (notional, bps, expected) => {
    expect(unwrap(computeFee(unwrap(cashMinor(notional)), unwrap(basisPoints(bps))))).toBe(expected);
  });

  it('never undercharges: fee * 10000 >= notional * bps for a sweep', () => {
    for (let n = 0; n < 3_000; n += 7) {
      for (const bps of [1, 7, 25, 333]) {
        const fee = unwrap(computeFee(n as never, bps as never));
        expect(fee * 10_000).toBeGreaterThanOrEqual(n * bps);
        expect((fee - 1) * 10_000).toBeLessThan(n * bps);
      }
    }
  });

  it('records fees to the venue sink and conserves cash including the sink', () => {
    let ledger = ledgerFor(1, 1_000_000, 0, 10_000);
    ledger = unwrap(applyFill(ledger, fill('buy', 3, 10_000, 8, 5)));
    expect(ledger.feeSinkMinor).toBe(13);
    expect(ledger.accounts[PLAYER]?.portfolio).toMatchObject({ cashMinor: 1_000_000 - 30_000 - 8, feesPaidMinor: 8, position: 3 });
    expect(ledger.accounts[STREET]?.portfolio.feesPaidMinor).toBe(5);
    expect(reconcile(ledger)).toEqual([]);
    expect(ledger.accounts[FEE_SINK_ACTOR_ID]).toBeUndefined();
  });
});

describe('integrity and rejections (no mutation)', () => {
  it('rejects a fill applied twice (no double counting)', () => {
    const ledger = ledgerFor(1, 1_000_000, 0, 10_000);
    const f = fill('buy', 1, 10_000);
    const once = unwrap(applyFill(ledger, f));
    expect(code(applyFill(once, f))).toBe('DUPLICATE_FILL');
    expect(once.accounts[PLAYER]?.portfolio.position).toBe(1);
  });

  it('rejects unknown accounts, self-fills, negative fees and overflow, leaving the ledger untouched', () => {
    const ledger = ledgerFor(1, 1_000_000, 0, 10_000);
    const before = JSON.stringify(ledger);
    expect(code(applyFill(ledger, { ...fill('buy', 1, 10_000), takerActorId: 'ghost' as ActorId }))).toBe('UNKNOWN_ACCOUNT');
    expect(code(applyFill(ledger, { ...fill('buy', 1, 10_000), makerActorId: PLAYER }))).toBe('SELF_TRADE');
    expect(code(applyFill(ledger, { ...fill('buy', 1, 10_000), takerFeeMinor: -1 as never }))).toBe('INVALID_FEE_RATE');
    const big = createLedger(unwrap(tickValueMinor(10_000)));
    const bigLedger = unwrap(openAccount(unwrap(openAccount(big, PLAYER, 0, 0, 1 as PriceTicks)), STREET, 0, 0, 1 as PriceTicks));
    expect(code(applyFill(bigLedger, fill('buy', 1_000_000, 100_000_000)))).toBe('NUMERIC_OVERFLOW');
    expect(JSON.stringify(ledger)).toBe(before);
  });

  it('rejects duplicate or reserved accounts and invalid opening balances', () => {
    const ledger = ledgerFor(1, 1_000, 0, 100);
    expect(code(openAccount(ledger, PLAYER, 1, 0, 100 as PriceTicks))).toBe('INVALID_ID');
    expect(code(openAccount(ledger, FEE_SINK_ACTOR_ID, 1, 0, 100 as PriceTicks))).toBe('INVALID_ID');
    expect(code(openAccount(ledger, 'x' as ActorId, 1.5, 0, 100 as PriceTicks))).toBe('INVALID_AMOUNT');
    expect(code(valueAccount(ledger, 'ghost' as ActorId, 100 as PriceTicks))).toBe('UNKNOWN_ACCOUNT');
  });

  it('reconcile detects phantom cash injected outside a fill', () => {
    const ledger = unwrap(applyFill(ledgerFor(1, 1_000_000, 0, 10_000), fill('buy', 1, 10_000)));
    const player = ledger.accounts[PLAYER];
    if (!player) throw new Error('missing account');
    const tampered: Ledger = { ...ledger, accounts: { ...ledger.accounts, [PLAYER]: { ...player, portfolio: { ...player.portfolio, cashMinor: (player.portfolio.cashMinor + 500) as never } } } };
    const problems = reconcile(tampered);
    expect(problems.some((p) => p.includes('player: cash'))).toBe(true);
    expect(problems.some((p) => p.includes('cash not conserved'))).toBe(true);
  });

  it('flipping from long to short realizes the long and opens a short lot', () => {
    let ledger = ledgerFor(1, 1_000_000, 2, 100);
    ledger = unwrap(applyFill(ledger, fill('sell', 5, 110)));
    const account = ledger.accounts[PLAYER];
    expect(account?.realizedPnlMinor).toBe(20); // 2 units * (110 - 100)
    expect(account?.lots).toEqual([{ quantity: -3, priceTicks: 110 }]);
    const value = unwrap(valueAccount(ledger, PLAYER, 105 as PriceTicks));
    expect(value.unrealizedPnlMinor).toBe(15); // short 3 from 110, mark 105
    expect(value.realizedPnlMinor + value.unrealizedPnlMinor - value.feesPaidMinor).toBe(value.pnlMinor);
  });
});

describe('book + ledger integration (seeded random trace)', () => {
  it('conserves cash and inventory and keeps the P&L identity for every actor', () => {
    let rng: PrngState = unwrap(createPrng('ledger-property-1'));
    const draw = (n: number) => {
      const d = nextIntBelow(rng, n);
      rng = d.state;
      return d.value;
    };
    const tv = unwrap(tickValueMinor(5)) as TickValueMinor;
    const fees: FeeSchedule = { makerBps: unwrap(basisPoints(2)), takerBps: unwrap(basisPoints(7)) };
    const actors = ['a0', 'a1', 'a2', 'a3'] as ActorId[];
    let ledger = createLedger(tv);
    for (const a of actors) ledger = unwrap(openAccount(ledger, a, 50_000_000, 500, 1_000 as PriceTicks));
    let book: OrderBook = EMPTY_BOOK;
    let seq = 0;
    let fills = 0;
    for (let i = 0; i < 1_500; i += 1) {
      seq += 1;
      const actor = actors[draw(actors.length)] as ActorId;
      const side: Side = draw(2) === 0 ? 'buy' : 'sell';
      const order = draw(4) === 0
        ? makeMarketOrder({ id: `o${i}`, actorId: actor, side, quantity: 1 + draw(5), arrivalSeq: seq, acceptedAt: i })
        : makeLimitOrder({ id: `o${i}`, actorId: actor, side, priceTicks: 995 + draw(11), quantity: 1 + draw(5), arrivalSeq: seq, acceptedAt: i });
      const out = submitOrder(book, order);
      if (!out.ok) continue;
      book = out.value.book;
      for (const execution of out.value.executions) {
        seq += 1;
        fills += 1;
        const f = unwrap(fillFromExecution(execution, `F${fills}` as FillId, unwrap(eventSeq(seq)), unwrap(virtualTimeMs(i)), fees, tv));
        ledger = unwrap(applyFill(ledger, f));
      }
    }
    expect(fills).toBeGreaterThan(100);
    expect(reconcile(ledger)).toEqual([]);
    for (const a of actors) {
      const value = unwrap(valueAccount(ledger, a, 1_003 as PriceTicks));
      expect(value.realizedPnlMinor + value.unrealizedPnlMinor - value.feesPaidMinor).toBe(value.pnlMinor);
    }
    // Zero-sum trading: total P&L plus venue fees equals only the revaluation of the
    // initial aggregate inventory (4 x 500 units) from the opening mark 1000 to 1003.
    const total = actors.reduce((sum, a) => sum + unwrap(valueAccount(ledger, a, 1_003 as PriceTicks)).pnlMinor, 0);
    expect(total + ledger.feeSinkMinor).toBe(4 * 500 * (1_003 - 1_000) * 5);
    const atOpeningMark = actors.reduce((sum, a) => sum + unwrap(valueAccount(ledger, a, 1_000 as PriceTicks)).pnlMinor, 0);
    expect(atOpeningMark + ledger.feeSinkMinor).toBe(0);
    expect(ZERO_FEES.takerBps).toBe(0);
  });
});
