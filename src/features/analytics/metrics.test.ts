import { describe, expect, it } from 'vitest';
import { playPolicy, IDLE } from '../../app/referencePolicies';
import { GAME_MODES } from '../play/modes';
import { debriefOf } from '../result/debrief';
import golden from './fixtures/metrics-golden.json';
import { metricsOfRun } from './fromRun';
import { drawdownOf, fillRatioOf, inventoryOf, markoutsOf, metricsOf, pnlBreakdownOf, type MetricsInput } from './metrics';

/** "a/b" in the fixture is an exact fraction written by hand. */
const frac = (v: string | number | null) => (typeof v === 'string' ? Number(v.split('/')[0]) / Number(v.split('/')[1]) : v);

describe('golden metrics fixture: hand calculations (TASK-6.2)', () => {
  const input = golden.input as MetricsInput;
  const m = metricsOf(input);
  const e = golden.expected;

  it('equity curve, drawdown and inventory path (6.2.1)', () => {
    // equity = cash + position x mark x 10, e.g. at 1 s: -1971 + 5 x 99 x 10 = 2979.
    expect(m.equityCurve.map((p) => p.equityMinor)).toEqual(e.equity);
    // Peak 3147 at 11 s, then 3116 at 12 s: a fall of 31 (the falls 21 and 30 earlier are smaller).
    expect(m.drawdown).toEqual({ available: true, value: { ...e.drawdown, shareOfPeak: frac(e.drawdown.shareOfPeak) } });
    // |position - 2| over time: 3 for 3 s, 1 for 8 s, 3 for 13 s, else 0 -> (9000 + 8000 + 39000) / 30000.
    expect(m.inventory).toEqual({ available: true, value: { ...e.inventory, timeWeightedAbsChange: frac(e.inventory.timeWeightedAbsChange) } });
  });

  it('fill ratio with its denominator (6.2.2)', () => {
    // 3 + 4 + 2 + 3 = 12 filled of 14 accepted; the refused order is not counted.
    expect(m.fillRatio).toEqual({ available: true, value: { ...e.fillRatio, ratio: frac(e.fillRatio.ratio) } });
    expect(m.rejectedOrders).toBe(1);
  });

  it('markouts at 1, 5, 10 and 30 s (6.2.3)', () => {
    // 5 s: buy 99 -> 98 (-1), sell 102 -> 98 (+4), sell 101 -> 100 (+1), buy 100 -> 103 (+3): 7/4 ticks; money -30 + 160 + 20 + 90 = 240.
    expect(m.markouts.map((x) => ({ horizonMs: x.horizonMs, measured: x.measured, tooLate: x.tooLate, averageTicks: x.averageTicks.available ? x.averageTicks.value : null, totalMinor: x.totalMinor.available ? x.totalMinor.value : null }))).toEqual(
      e.markouts.map((x) => ({ ...x, averageTicks: frac(x.averageTicks) })),
    );
    expect(m.markouts[3]?.averageTicks).toEqual({ available: false, reason: 'Every fill came less than 30 s before the end, so no price exists at this horizon.' });
  });

  it('realized, mark-to-market and fees add up to the profit or loss (6.2.4)', () => {
    // FIFO: 2@100 and 3@99 bought; sell 4@102 closes 2@100 (+4) and 2@99 (+6); sell 2@101 closes 1@99 (+2) and opens a short 1@101;
    // buy 3@100 closes the short (+1) and opens 2@100. Realized 13 ticks = 130; open 2 x (103 - 100) x 10 = 60; fees 4.
    expect(m.pnl).toEqual(e.pnl);
    const last = m.equityCurve[m.equityCurve.length - 1];
    expect(m.pnl.pnlMinor).toBe((last?.equityMinor ?? 0) - (input.startCashMinor + input.startInventory * input.startMidTicks * input.tickValueMinor));
  });
});

describe('unavailable measures are flagged, never zero (6.2.5)', () => {
  it('names the reason when a measure cannot be computed', () => {
    expect(fillRatioOf([], 0)).toEqual({ available: false, reason: 'No order was accepted, so there is nothing to divide by.' });
    expect(fillRatioOf([], 5)).toEqual({ available: true, value: { filledQuantity: 0, acceptedQuantity: 5, ratio: 0 } });
    expect(drawdownOf([{ at: 0, equityMinor: 5, position: 0 }])).toEqual({ available: false, reason: 'There are not enough price points to measure a fall in equity.' });
    expect(drawdownOf([{ at: 0, equityMinor: -5, position: 0 }, { at: 1, equityMinor: -9, position: 0 }])).toEqual({ available: true, value: { amountMinor: 4, peakAt: 0, troughAt: 1, shareOfPeak: null } });
    expect(inventoryOf([], 0, 10)).toEqual({ available: false, reason: 'There is no position history.' });
    expect(inventoryOf([{ at: 0, cashMinor: 0, position: 0, markTicks: 1 }], 0, 0)).toEqual({ available: false, reason: 'The session lasted no time, so a time-weighted average is undefined.' });
    const none = markoutsOf([], [{ at: 0, cashMinor: 0, position: 0, markTicks: 1 }], 1_000, 1);
    expect(none.every((h) => !h.averageTicks.available && h.measured === 0)).toBe(true);
    expect(none[0]?.averageTicks).toEqual({ available: false, reason: 'No order of yours traded.' });
    expect(pnlBreakdownOf({ fills: [], finalMarkTicks: 90, tickValueMinor: 1, startMidTicks: 100, startInventory: 0 })).toEqual({ realizedMinor: 0, markToMarketMinor: 0, feesMinor: 0, pnlMinor: 0, openPosition: 0 });
  });

  it('nothing is NaN or infinite for an idle run', () => {
    const mode = GAME_MODES[0];
    if (mode === undefined) throw new Error('mode');
    const run = playPolicy(mode, 'metrics00001', IDLE);
    const m = metricsOfRun(run.snapshot.events, run.snapshot.samples, run.result, mode.scenario);
    expect(JSON.stringify(m)).not.toMatch(/NaN|Infinity|null/);
    expect(m.fillRatio.available).toBe(false);
    expect(m.markouts.every((h) => !h.averageTicks.available)).toBe(true);
  });
});

describe('metrics of real runs agree with the engine (every mode)', () => {
  it('profit or loss, fees, final position and filled quantity match the engine result and the debrief', () => {
    for (const mode of GAME_MODES) {
      const run = playPolicy(mode, 'metrics00002', { name: 'q', halfSpreadTicks: 3, size: 2, requoteEverySec: 8, inventoryBand: 6 });
      const m = metricsOfRun(run.snapshot.events, run.snapshot.samples, run.result, mode.scenario);
      const d = debriefOf(run.snapshot, run.result, mode);
      expect(m.pnl.pnlMinor, mode.id).toBe(run.result.valuation.pnlMinor);
      expect(m.pnl.feesMinor, mode.id).toBe(run.result.totalFeesMinor);
      expect(m.pnl.openPosition, mode.id).toBe(run.result.finalPortfolio.position);
      expect(m.fillRatio.available && m.fillRatio.value.filledQuantity, mode.id).toBe(d.stats.quantityFilled);
      expect(m.fillRatio.available && m.fillRatio.value.acceptedQuantity, mode.id).toBe(d.stats.quantityPlaced);
      const ten = m.markouts.find((h) => h.horizonMs === 10_000);
      expect(ten?.measured, mode.id).toBe(d.markoutCount);
      expect(m.drawdown.available && m.drawdown.value.amountMinor, mode.id).toBeGreaterThanOrEqual(0);
    }
  });
});
