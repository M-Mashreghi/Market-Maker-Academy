import { describe, expect, it } from 'vitest';
import { IDLE, playPolicy } from '../../app/referencePolicies';
import { findMode } from '../play/modes';
import { diagnose, diagnosticInputOfRun, RULES, type DiagnosticInput, type Placement, type Rejection } from './diagnostics';
import type { FillInput, PathPoint } from './metrics';

const point = (at: number, position: number, markTicks = 100): PathPoint => ({ at, cashMinor: 0, position, markTicks });
const base = (over: Partial<DiagnosticInput> = {}): DiagnosticInput => ({
  points: [point(0, 0), point(120_000, 0)],
  fills: [],
  placements: [],
  acceptedOrders: 0,
  rejections: [],
  endMs: 120_000,
  startInventory: 0,
  maxAbsInventory: 10,
  ...over,
});
const ids = (input: DiagnosticInput) => diagnose(input).map((d) => d.id);
const fill = (at: number, side: 'buy' | 'sell', priceTicks: number): FillInput => ({ at, side, quantity: 1, priceTicks, feeMinor: 0 });
const reject = (at: number, code: Rejection['code'] = 'POSITION_LIMIT'): Rejection => ({ at, code, message: `refused at ${at}` });
const place = (at: number, priceTicks: number, markTicks = 100): Placement => ({ at, side: priceTicks < markTicks ? 'buy' : 'sell', priceTicks, markTicks });

describe('diagnostics: each rule fires on its pattern and stays silent just below it (TASK-6.4)', () => {
  it('sustained inventory: 5 units away (half of a limit of 10) for 30 s', () => {
    const held = base({ points: [point(0, 0), point(10_000, 5), point(25_000, 6), point(40_000, 2), point(120_000, 2)] });
    const d = diagnose(held)[0];
    expect(d?.id).toBe('sustained_inventory');
    expect(d?.evidence.map((e) => e.atMs)).toEqual([10_000, 40_000]);
    expect(d?.text).toContain('From 0:10 to 0:40');
    expect(d?.text).toContain('up to 6');
    expect(d?.lessonId).toBe('L09');
    // False positives: 29.999 s is too short; 4 units is under the threshold; the start inventory is the reference, not zero.
    expect(ids(base({ points: [point(0, 0), point(10_000, 5), point(39_999, 0), point(120_000, 0)] }))).toEqual([]);
    expect(ids(base({ points: [point(0, 0), point(10_000, 4), point(120_000, 4)] }))).toEqual([]);
    expect(ids(base({ startInventory: 10, points: [point(0, 10), point(120_000, 10)] }))).toEqual([]);
    // Held to the end counts up to the end time.
    expect(diagnose(base({ points: [point(0, 0), point(90_000, -5)] }))[0]?.evidence[1]?.atMs).toBe(120_000);
    expect(RULES.inventoryUnits(2)).toBe(3);
  });

  it('many rejections: 3 or more and at least a quarter of orders sent', () => {
    const d = diagnose(base({ acceptedOrders: 9, rejections: [reject(1_000), reject(2_000), reject(3_000)] }))[0];
    expect(d?.id).toBe('many_rejections');
    expect(d?.text).toContain('3 of your 12 orders (25%)');
    expect(d?.evidence).toEqual([{ atMs: 1_000, text: 'refused at 1000' }, { atMs: 2_000, text: 'refused at 2000' }, { atMs: 3_000, text: 'refused at 3000' }]);
    expect(d?.lessonId).toBe('L14');
    expect(diagnose(base({ acceptedOrders: 0, rejections: [reject(1, 'INVALID_QUANTITY'), reject(2, 'INVALID_QUANTITY'), reject(3)] }))[0]?.lessonId).toBe('L10');
    expect(ids(base({ acceptedOrders: 10, rejections: [reject(1), reject(2), reject(3)] }))).toEqual([]);
    expect(ids(base({ acceptedOrders: 0, rejections: [reject(1), reject(2)] }))).toEqual([]);
  });

  it('wide quotes: half of 5+ limit orders 8+ ticks away and at most 0.2 fills per order', () => {
    const placements = [place(1_000, 90), place(2_000, 109), place(3_000, 92), place(4_000, 101), place(5_000, 99)];
    const d = diagnose(base({ placements, acceptedOrders: 5, fills: [fill(4_000, 'sell', 101)] }))[0];
    expect(d?.id).toBe('wide_quotes');
    expect(d?.evidence.map((e) => e.atMs)).toEqual([1_000, 2_000, 3_000]);
    expect(d?.evidence[0]?.text).toBe('Buy at 90 ticks with the public price at 100 (10 ticks away).');
    expect(d?.lessonId).toBe('L07');
    expect(ids(base({ placements: placements.slice(0, 4), acceptedOrders: 4 }))).toEqual([]);
    expect(ids(base({ placements: [place(1, 93), place(2, 107), place(3, 99), place(4, 101), place(5, 99)], acceptedOrders: 5 }))).toEqual([]);
    expect(ids(base({ placements, acceptedOrders: 5, fills: [fill(1, 'buy', 99), fill(2, 'sell', 101)] }))).toEqual([]);
  });

  it('adverse markouts: 5+ measurable fills, average -2 ticks or worse, 60% against', () => {
    const points = [point(0, 0, 100), point(12_000, 0, 96), point(32_000, 0, 104), point(52_000, 0, 98), point(120_000, 0, 98)];
    const fills = [fill(1_000, 'buy', 100), fill(2_000, 'buy', 99), fill(22_000, 'sell', 100), fill(41_000, 'sell', 96), fill(42_000, 'buy', 101)];
    // 10 s later (last point at or before): 100 (0), 96 (-3), 104 (-4), 104 (-8), 98 (-3): average -3.6, 4 of 5 against.
    const d = diagnose(base({ points, fills }))[0];
    expect(d?.id).toBe('adverse_markouts');
    expect(d?.text).toContain('Ten seconds after 4 of your 5 measurable fills the public price had moved against you, by 3.6 ticks on average');
    expect(d?.evidence[0]).toEqual({ atMs: 41_000, text: 'Sold 1 at 96; ten seconds later the public price was 104 (-8 ticks).' });
    expect(d?.lessonId).toBe('L15');
    expect(d?.caveat).toMatch(/can also be chance/);
    // Too few measurable fills (one is within 10 s of the end), a milder average, or under 60% against: silent.
    expect(ids(base({ points, fills: fills.slice(0, 4) }))).toEqual([]);
    expect(ids(base({ points, fills: [...fills.slice(0, 4), fill(115_000, 'buy', 90)] }))).toEqual([]);
    const mixed = [fill(1_000, 'buy', 95), fill(2_000, 'buy', 95), fill(22_000, 'sell', 106), fill(41_000, 'sell', 96), fill(42_000, 'buy', 101)];
    expect(ids(base({ points, fills: mixed }))).toEqual([]);
  });

  it('every diagnosis has evidence times, a lesson and a caveat, and never claims a cause', () => {
    const all = diagnose(base({
      points: [point(0, 0, 100), point(10_000, 6, 96), point(50_000, 6, 104), point(120_000, 6, 98)],
      fills: [fill(1_000, 'buy', 100), fill(2_000, 'buy', 99), fill(22_000, 'sell', 100), fill(41_000, 'sell', 95), fill(42_000, 'buy', 108)],
      placements: Array.from({ length: 30 }, (_, i) => place(i * 1_000, 90)),
      acceptedOrders: 30,
      rejections: [reject(1), reject(2), reject(3), reject(4), reject(5), reject(6), reject(7), reject(8), reject(9), reject(10)],
    }));
    expect(all.map((d) => d.id)).toEqual(['sustained_inventory', 'many_rejections', 'wide_quotes', 'adverse_markouts']);
    for (const d of all) {
      expect(d.evidence.length).toBeGreaterThan(0);
      expect(d.lessonId).toMatch(/^L\d\d$/);
      expect(d.caveat.length).toBeGreaterThan(20);
      expect(`${d.title} ${d.text}`).not.toMatch(/\b(because|caused|due to|the reason)\b/i);
    }
  });
});

describe('diagnostics on real runs', () => {
  const mode = findMode('classic');
  if (mode === undefined) throw new Error('classic');
  const run = (policy: Parameters<typeof playPolicy>[2]) => {
    const r = playPolicy(mode, 'diagnose0001', policy);
    return diagnose(diagnosticInputOfRun(r.snapshot.events, r.snapshot.samples, r.result, mode.scenario)).map((d) => d.id);
  };

  it('stay silent for doing nothing, and fire on wide quotes and on oversized orders', () => {
    expect(run(IDLE)).toEqual([]);
    expect(run({ name: 'wide', halfSpreadTicks: 12, size: 1, requoteEverySec: 10 })).toContain('wide_quotes');
    expect(run({ name: 'huge', halfSpreadTicks: 3, size: 50, requoteEverySec: 10 })).toContain('many_rejections');
  });
});
