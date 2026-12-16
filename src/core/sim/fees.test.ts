/**
 * Fee reservations and the maker/taker fee path (TASK-1.10.3).
 * Fees: maker 10 bps, taker 25 bps, rounded up toward the payer.
 */
import { describe, expect, it } from 'vitest';
import scenarioS01 from '../../../examples/scenario-S01.json';
import { advanceUntilTrue, ask, bid, freeCash, must, startAt } from '../../test/engineKit';
import type { BasisPoints, OrderId, Quantity, ScenarioDefinition } from '../types';
import { createEngine, strictInvariantProbe } from './run';

const S01 = scenarioS01 as ScenarioDefinition;
const MAKER = 10;
const TAKER = 25;
const api = createEngine({ fees: { makerBps: MAKER as BasisPoints, takerBps: TAKER as BasisPoints }, invariantProbe: strictInvariantProbe });
const fee = (notional: number, bps: number) => Math.ceil((notional * bps) / 10_000);
const withCash = (cash: number): ScenarioDefinition => ({ ...S01, id: 'S96', portfolio: { ...S01.portfolio, initialCashMinor: cash } });
const AT = 6_000;
// The book at AT does not depend on the player's cash, so one probe run tells us the prices.
const probeView = api.getPlayerView(startAt(api, S01, 'fees', AT));
const bestAsk = probeView.asks[0]?.priceTicks ?? 0;
const bestBid = probeView.bids[0]?.priceTicks ?? 0;

describe('reservation boundaries include the worst-case fee', () => {
  it('a marketable limit buy is checked at its limit with the higher rate: exact cash passes, one unit less fails', () => {
    const limit = bestAsk + 3;
    const reserve = 2 * limit + fee(2 * limit, TAKER);
    expect(api.submitAction(startAt(api, withCash(reserve), 'fees', AT), bid('x', limit, 2)).rejection).toBeNull();
    expect(api.submitAction(startAt(api, withCash(reserve - 1), 'fees', AT), bid('x', limit, 2)).rejection?.code).toBe('INSUFFICIENT_CASH');
  });

  it('a market buy is checked at the worst-case cost of walking the asks with per-fill taker fees', () => {
    const cost = bestAsk + fee(bestAsk, TAKER);
    const market = { kind: 'place_market', orderId: 'm' as OrderId, side: 'buy', quantity: 1 as Quantity } as const;
    expect(api.submitAction(startAt(api, withCash(cost), 'fees', AT), market).rejection).toBeNull();
    expect(api.submitAction(startAt(api, withCash(cost - 1), 'fees', AT), market).rejection?.code).toBe('INSUFFICIENT_CASH');
  });
});

describe('the fee path', () => {
  it('the immediately matched part of a limit order pays the taker fee at the resting price', () => {
    const s = startAt(api, S01, 'fees', AT);
    const t = api.submitAction(s, bid('cross', bestAsk + 3, 1));
    const v = api.getPlayerView(t.state);
    const fill = v.myFills[0];
    expect(fill?.priceTicks).toBe(bestAsk);
    expect(fill?.takerFeeMinor).toBe(fee(bestAsk, TAKER));
    expect(v.portfolio.cashMinor).toBe(S01.portfolio.initialCashMinor - bestAsk - fee(bestAsk, TAKER));
  });

  it('a sell pays its fee out of the proceeds and needs no cash reservation', () => {
    const s = must(api.submitAction(startAt(api, withCash(0), 'fees', AT), { kind: 'place_market', orderId: 's' as OrderId, side: 'sell', quantity: 1 as Quantity }));
    const v = api.getPlayerView(s);
    expect(v.portfolio.cashMinor).toBe(bestBid - fee(bestBid, TAKER));
    expect(v.portfolio.reservedCashMinor).toBe(0);
  });

  it('a resting bid filled as maker pays the maker fee and releases the unused part of its fee reservation', () => {
    let s = startAt(api, S01, 'fees', AT);
    const price = bestBid + 1;
    s = must(api.submitAction(s, bid('rest', price, 8)));
    const before = api.getPlayerView(s);
    expect(before.portfolio.reservedCashMinor).toBe(8 * price + fee(8 * price, TAKER));
    s = advanceUntilTrue(api, s, (v) => v.myFills.length > 0);
    const after = api.getPlayerView(s);
    const fills = after.myFills;
    expect(fills.length).toBeGreaterThan(0);
    for (const f of fills) {
      expect(f.makerActorId).toBe('player');
      expect(f.makerFeeMinor).toBe(fee(f.quantity * price, MAKER));
    }
    const filled = fills.reduce((n, f) => n + f.quantity, 0);
    const paid = fills.reduce((n, f) => n + f.quantity * price + f.makerFeeMinor, 0);
    expect(after.portfolio.cashMinor).toBe(S01.portfolio.initialCashMinor - paid);
    const open = 8 - filled;
    expect(after.portfolio.reservedCashMinor).toBe(open === 0 ? 0 : open * price + fee(open * price, TAKER));
    // Paying the lower maker rate can only free cash, never consume more than was reserved.
    expect(freeCash(after)).toBeGreaterThanOrEqual(freeCash(before));
    expect(freeCash(after) - freeCash(before)).toBeLessThanOrEqual(fee(8 * price, TAKER));
  });

  it('a resting ask filled as maker receives proceeds minus the maker fee', () => {
    let s = startAt(api, S01, 'fees', AT);
    const price = bestBid + 1;
    s = must(api.submitAction(s, ask('rest-ask', price, 6)));
    s = advanceUntilTrue(api, s, (v) => v.myFills.length > 0);
    const v = api.getPlayerView(s);
    const received = v.myFills.reduce((n, f) => n + f.quantity * price - fee(f.quantity * price, MAKER), 0);
    expect(v.myFills.length).toBeGreaterThan(0);
    expect(v.portfolio.cashMinor).toBe(S01.portfolio.initialCashMinor + received);
    expect(v.portfolio.feesPaidMinor).toBe(v.myFills.reduce((n, f) => n + f.makerFeeMinor, 0));
  });
});
