import { describe, expect, it } from 'vitest';
import { adjustSpread, analyzeQuote, initialDraft, parsePrice, parseSize, shiftQuote } from './quote';
import type { PublicRunView, ScenarioDefinition } from '../../core/types';

const view = (bid: number | null, ask: number | null) =>
  ({
    bids: bid === null ? [] : [{ priceTicks: bid, quantity: 3, orderCount: 1 }],
    asks: ask === null ? [] : [{ priceTicks: ask, quantity: 3, orderCount: 1 }],
  }) as unknown as PublicRunView;

describe('quote editing helpers', () => {
  it('starts one tick inside a wide market, at the touch in a tight one, around the scenario mid in an empty one', () => {
    expect(initialDraft(view(9_990, 10_010), 10_000)).toEqual({ bid: '9991', ask: '10009', size: '1' });
    expect(initialDraft(view(9_999, 10_001), 10_000)).toEqual({ bid: '9999', ask: '10001', size: '1' });
    expect(initialDraft(view(null, null), 10_000)).toEqual({ bid: '9999', ask: '10001', size: '1' });
  });

  it('widens, narrows and shifts by whole ticks and never below 1 tick', () => {
    const d = { bid: '100', ask: '104', size: '2' };
    expect(adjustSpread(d, 1)).toEqual({ bid: '99', ask: '105', size: '2' });
    expect(adjustSpread(d, -1)).toEqual({ bid: '101', ask: '103', size: '2' });
    expect(shiftQuote(d, 1)).toEqual({ bid: '101', ask: '105', size: '2' });
    expect(shiftQuote(d, -1)).toEqual({ bid: '99', ask: '103', size: '2' });
    expect(shiftQuote({ bid: '1', ask: '3', size: '1' }, -5)).toEqual({ bid: '1', ask: '1', size: '1' });
    expect(adjustSpread({ bid: '', ask: '104', size: '1' }, 1)).toBeNull();
    expect(shiftQuote({ bid: '100.5', ask: '104', size: '1' }, 1)).toBeNull();
  });

  it('parses prices and sizes as whole numbers only', () => {
    expect(parsePrice(' 10000 ')).toEqual({ ok: true, value: 10_000 });
    expect(parseSize('3')).toEqual({ ok: true, value: 3 });
  });
});

describe('analyzeQuote numbers', () => {
  const scenario = {
    asset: { symbol: 'SYNTH-USD', initialMidTicks: 10_000, tickValueMinor: 1 },
    portfolio: { initialCashMinor: 1_000_000, initialInventory: 10, maxAbsInventory: 25, shortAllowed: false },
  } as unknown as ScenarioDefinition;
  const live = {
    ...view(9_998, 10_003),
    myOrders: [],
    portfolio: { cashMinor: 1_000_000, position: 10, reservedCashMinor: 0, reservedPosition: 0, feesPaidMinor: 0 },
  } as unknown as PublicRunView;

  it('computes midpoints, spread, skew and projected exposure exactly', () => {
    const a = analyzeQuote({ bid: '9999', ask: '10004', size: '3' }, { view: live, scenario });
    expect(a.marketMid).toBe(10_000.5);
    expect(a.quoteMid).toBe(10_001.5);
    expect(a.spread).toBe(5);
    expect(a.skew).toBe(1);
    expect(a.bidReservationMinor).toBe(29_997);
    expect(a.positionIfBidFills).toBe(13);
    expect(a.positionIfAskFills).toBe(7);
    expect(a.blocking).toEqual([]);
  });

  it('reserves the highest fee rate on the bid, rounded up', () => {
    const a = analyzeQuote({ bid: '9999', ask: '10004', size: '3' }, { view: live, scenario, fees: { makerBps: 5, takerBps: 15 } as never });
    expect(a.bidReservationMinor).toBe(29_997 + Math.ceil((29_997 * 15) / 10_000));
  });

  it('has no midpoint or skew when one side of the book is empty', () => {
    const a = analyzeQuote({ bid: '9999', ask: '10004', size: '3' }, { view: { ...live, asks: [] }, scenario });
    expect(a.marketMid).toBeNull();
    expect(a.skew).toBeNull();
    expect(a.spread).toBe(5);
  });
});
