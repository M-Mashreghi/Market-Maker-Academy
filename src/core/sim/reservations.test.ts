/**
 * Reservations inside a live run (TASK-1.10.2): cancel/replace ("amend"),
 * partial fills and full fills release exactly what they reserved, never twice.
 */
import { describe, expect, it } from 'vitest';
import scenarioS01 from '../../../examples/scenario-S01.json';
import { advanceUntilTrue, ask, bid, cancel, freeCash, freeInventory, must, startAt } from '../../test/engineKit';
import type { EngineApi, ScenarioDefinition } from '../types';
import { createEngine, strictInvariantProbe, type EngineOptions } from './run';

const S01 = scenarioS01 as ScenarioDefinition;
const SMALL: ScenarioDefinition = { ...S01, id: 'S95', portfolio: { ...S01.portfolio, initialCashMinor: 100_000 } };

function engineWith(options: EngineOptions = {}): EngineApi {
  return createEngine({ ...options, invariantProbe: strictInvariantProbe });
}

describe('cancel and replace never double-reserve', () => {
  const api = engineWith();

  it('a replacement that fits only after the cancel is rejected before it and accepted after it', () => {
    let s = startAt(api, SMALL, 'amend', 2_000);
    s = must(api.submitAction(s, bid('b1', 9_990, 9)));
    expect(api.getPlayerView(s).portfolio.reservedCashMinor).toBe(89_910);
    expect(api.submitAction(s, bid('b2', 9_990, 2)).rejection?.code).toBe('INSUFFICIENT_CASH');
    s = must(api.submitAction(s, cancel('b1')));
    expect(api.getPlayerView(s).portfolio.reservedCashMinor).toBe(0);
    s = must(api.submitAction(s, bid('b2', 9_990, 10)));
    expect(api.getPlayerView(s).portfolio.reservedCashMinor).toBe(99_900);
  });

  it('twenty cancel/replace cycles at one instant keep the reservation equal to the one live order', () => {
    let s = startAt(api, SMALL, 'amend-loop', 2_000);
    for (let i = 0; i < 20; i += 1) {
      if (i > 0) s = must(api.submitAction(s, cancel(`q${i - 1}`)));
      s = must(api.submitAction(s, bid(`q${i}`, 9_000 + i, 10)));
      const v = api.getPlayerView(s);
      expect(v.portfolio.reservedCashMinor).toBe((9_000 + i) * 10);
      expect(v.myOrders.map((o) => o.id)).toEqual([`q${i}`]);
    }
  });

  it('a sell replaced at a new price keeps exactly one inventory reservation', () => {
    let s = startAt(api, S01, 'amend-sell', 2_000);
    s = must(api.submitAction(s, ask('a1', 10_200, 10)));
    expect(api.submitAction(s, ask('a2', 10_300, 1)).rejection?.code).toBe('INSUFFICIENT_INVENTORY');
    s = must(api.submitAction(s, cancel('a1')));
    s = must(api.submitAction(s, ask('a2', 10_300, 10)));
    expect(api.getPlayerView(s).portfolio.reservedPosition).toBe(10);
  });
});

describe('partial and full fills release exactly the filled part', () => {
  it('a resting bid: each fill moves reserved cash into spent cash, so free cash is unchanged (zero fees)', () => {
    const api = engineWith();
    let s = startAt(api, S01, 'partial-bid-3', 2_000);
    const best = api.getPlayerView(s).bids[0]?.priceTicks ?? 9_990;
    s = must(api.submitAction(s, bid('pb', best + 1, 12)));
    const before = api.getPlayerView(s);
    s = advanceUntilTrue(api, s, (v) => v.myFills.length >= 2 || v.myOrders.length === 0);
    const after = api.getPlayerView(s);
    const filled = after.myFills.reduce((n, f) => n + f.quantity, 0);
    expect(filled).toBeGreaterThan(0);
    expect(after.portfolio.cashMinor).toBe(before.portfolio.cashMinor - filled * (best + 1));
    expect(after.portfolio.reservedCashMinor).toBe((12 - filled) * (best + 1));
    expect(freeCash(after)).toBe(freeCash(before));
    if (filled < 12) {
      s = must(api.submitAction(s, cancel('pb')));
      expect(api.getPlayerView(s).portfolio.reservedCashMinor).toBe(0);
      expect(freeCash(api.getPlayerView(s))).toBe(after.portfolio.cashMinor);
    }
  });

  it('a resting ask: each fill moves reserved inventory out, so free inventory is unchanged', () => {
    const api = engineWith();
    let s = startAt(api, S01, 'partial-ask', 2_000);
    const best = api.getPlayerView(s).asks[0]?.priceTicks ?? 10_010;
    s = must(api.submitAction(s, ask('pa', best - 1, 10)));
    const before = api.getPlayerView(s);
    expect(freeInventory(before)).toBe(0);
    s = advanceUntilTrue(api, s, (v) => v.myFills.length >= 2 || v.myOrders.length === 0);
    const after = api.getPlayerView(s);
    const sold = after.myFills.reduce((n, f) => n + f.quantity, 0);
    expect(sold).toBeGreaterThan(0);
    expect(after.portfolio.position).toBe(10 - sold);
    expect(after.portfolio.reservedPosition).toBe(10 - sold);
    expect(freeInventory(after)).toBe(0);
  });
});
