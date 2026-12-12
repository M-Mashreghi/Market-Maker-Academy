import { describe, expect, it } from 'vitest';
import { adjustSpread, initialDraft, parsePrice, parseSize, shiftQuote } from './quote';
import type { PublicRunView } from '../../core/types';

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
