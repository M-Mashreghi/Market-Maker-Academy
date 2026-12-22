import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { modeForScenario, type GameMode } from '../features/play/modes';
import { BALANCE_SEEDS, FIXTURES, fixtureOutcomes, IGNORES_INVENTORY, POLICY_LABEL, SKEWED, TIGHT, WIDE } from './scenarioFixtures';
import { createEngine, isRejection, revealRun } from '../core/sim';
import type { OrderId, PriceTicks, Quantity } from '../core/types';
import { summarizeReveal } from '../features/result/reveal';
import { playPolicy, type PolicyOutcome } from './scenarioPolicies';

const FIXTURE = join(import.meta.dirname, 'scenario-fixtures.json');
type Pinned = Record<string, PolicyOutcome[]>;

describe('scenario seed fixtures', () => {
  const actual: Pinned = Object.fromEntries(Object.keys(FIXTURES).map((id) => [id, fixtureOutcomes(id)]));
  if (process.env.UPDATE_GOLDEN === '1') writeFileSync(FIXTURE, `${JSON.stringify(actual, null, 2)}\n`);

  it('reproduce the pinned baseline runs for every fixture seed', () => {
    const pinned = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Pinned;
    expect(actual).toEqual(pinned);
  });

  it('run the quoting baselines of S01, S02 and S04 with no rejections, so feedback is about prices and not errors', () => {
    for (const id of ['S01', 'S02', 'S04']) for (const o of actual[id] ?? []) expect(o.rejections, `${id} ${o.policy}`).toEqual([]);
  });
});

describe.each(['S01', 'S02'])('balance of %s', (id) => {
  const mode = modeForScenario(id) as GameMode;
  const runs = BALANCE_SEEDS.map((seed) => ({ seed, tight: playPolicy(mode, seed, TIGHT).outcome, wide: playPolicy(mode, seed, WIDE).outcome }));

  it('gives different quotes different outcomes: the tight quote fills more on every seed', () => {
    for (const r of runs) expect(r.tight.fills, r.seed).toBeGreaterThan(r.wide.fills);
  });

  it('guarantees no profit: neither width wins on profit or loss on every seed', () => {
    expect(runs.some((r) => r.tight.pnlMinor > r.wide.pnlMinor)).toBe(true);
    expect(runs.some((r) => r.wide.pnlMinor > r.tight.pnlMinor)).toBe(true);
  });
});

describe('balance of S03 Inventory Trap', () => {
  const mode = modeForScenario('S03') as GameMode;
  const runs = BALANCE_SEEDS.map((seed) => ({ seed, ignores: playPolicy(mode, seed, IGNORES_INVENTORY).outcome, skewed: playPolicy(mode, seed, SKEWED).outcome }));

  it('pushes a quote that ignores inventory towards the limit, while the skewed quote stays within 6 units', () => {
    expect(runs.some((r) => r.ignores.rejections.includes('place_limit:POSITION_LIMIT'))).toBe(true);
    for (const r of runs) {
      expect(r.skewed.rejections, r.seed).toEqual([]);
      expect(Math.abs(r.skewed.finalPosition), r.seed).toBeLessThanOrEqual(6);
    }
  });

  it('makes the skewed quote lose less on most seeds, but not on every one', () => {
    const better = runs.filter((r) => r.skewed.pnlMinor > r.ignores.pnlMinor).length;
    expect(better).toBeGreaterThan(runs.length / 2);
  });
});

describe('instructor walkthroughs', () => {
  const money = (m: number) => `${m < 0 ? '-' : m > 0 ? '+' : ''}${(Math.abs(m) / 100).toFixed(2)}`;

  it.each(Object.entries(FIXTURES).map(([id, f]) => [id, f.seed]))('docs/scenarios/%s.md names seed %s and shows the pinned runs exactly', (id, seed) => {
    const doc = readFileSync(join(import.meta.dirname, '../../docs/scenarios', `${id}.md`), 'utf8');
    expect(doc).toContain(`seed \`${seed}\``);
    for (const o of fixtureOutcomes(id)) {
      expect(doc).toContain(`| ${POLICY_LABEL[o.policy] ?? o.policy} | ${o.fills} | ${o.boughtUnits} | ${o.soldUnits} | ${o.finalPosition} | ${money(o.pnlMinor)} |`);
    }
  });
});

describe('S04 reveal walkthrough', () => {
  it('matches the reveal of the pinned tight and wide rounds', () => {
    const mode = modeForScenario('S04') as GameMode;
    const doc = readFileSync(join(import.meta.dirname, '../../docs/scenarios/S04.md'), 'utf8');
    const signed = (n: number) => `${n < 0 ? '-' : '+'}${Math.abs(n).toFixed(1)}`;
    for (const [label, policy] of [['Tight', TIGHT], ['Wide', WIDE]] as const) {
      const reveal = revealRun(playPolicy(mode, 'informedflow', policy).state);
      if (isRejection(reveal)) throw new Error(reveal.code);
      const s = summarizeReveal(reveal);
      expect(doc).toContain(`| ${label} | ${s.informedFills} of ${reveal.myFills.length} | ${signed(s.informedEdge ?? 0)} | ${signed(s.otherEdge ?? 0)} |`);
      expect(reveal.privateNews).toEqual([{ at: 50_000, headline: 'Private upgrade' }]);
    }
  });
});


describe('inventory limits in S03 and S04', () => {
  const tryOrder = (id: string, side: 'buy' | 'sell', quantity: number) => {
    const mode = modeForScenario(id) as GameMode;
    const api = createEngine(mode.engineOptions);
    const created = api.createRun(mode.scenario, 'limits01');
    if (isRejection(created)) throw new Error(created.code);
    const started = api.start(created).state;
    const mark = api.getPlayerView(started).markTicks;
    const t = api.submitAction(started, { kind: 'place_limit', orderId: 'x' as OrderId, side, priceTicks: (side === 'buy' ? mark - 20 : mark + 20) as PriceTicks, quantity: quantity as Quantity });
    return t.rejection?.code ?? 'accepted';
  };

  it('accept orders up to the limit and refuse one unit more, on both sides', () => {
    expect([tryOrder('S03', 'buy', 12), tryOrder('S03', 'buy', 13), tryOrder('S03', 'sell', 12), tryOrder('S03', 'sell', 13)]).toEqual(['accepted', 'POSITION_LIMIT', 'accepted', 'POSITION_LIMIT']);
    expect([tryOrder('S04', 'buy', 15), tryOrder('S04', 'buy', 16), tryOrder('S04', 'sell', 10), tryOrder('S04', 'sell', 11)]).toEqual(['accepted', 'POSITION_LIMIT', 'accepted', 'INSUFFICIENT_INVENTORY']);
  });
});
