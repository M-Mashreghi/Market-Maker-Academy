import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { modeForScenario, type GameMode } from '../features/play/modes';
import { BALANCE_SEEDS, FIXTURE_SEEDS, fixtureOutcomes, TIGHT, WIDE } from './scenarioFixtures';
import { playPolicy, type PolicyOutcome } from './scenarioPolicies';

const FIXTURE = join(import.meta.dirname, 'scenario-fixtures.json');
type Pinned = Record<string, PolicyOutcome[]>;

describe('scenario seed fixtures', () => {
  const actual: Pinned = Object.fromEntries(Object.entries(FIXTURE_SEEDS).map(([id, seed]) => [id, fixtureOutcomes(id, seed)]));
  if (process.env.UPDATE_GOLDEN === '1') writeFileSync(FIXTURE, `${JSON.stringify(actual, null, 2)}\n`);

  it('reproduce the pinned baseline runs for every fixture seed', () => {
    const pinned = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Pinned;
    expect(actual).toEqual(pinned);
  });

  it('run every baseline policy with no rejections, so feedback is about prices and not errors', () => {
    for (const outcomes of Object.values(actual)) for (const o of outcomes) expect(o.rejections).toEqual([]);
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

describe('instructor walkthroughs', () => {
  const LABEL: Record<string, string> = {
    'no action': 'No action: never quote',
    tight: 'Tight: 1 tick from the mark, 2 units, re-quoted every 10 s',
    wide: 'Wide: 6 ticks from the mark, 2 units, re-quoted every 10 s',
  };
  const money = (m: number) => `${m < 0 ? '-' : m > 0 ? '+' : ''}${(Math.abs(m) / 100).toFixed(2)}`;

  it.each(Object.entries(FIXTURE_SEEDS))('docs/scenarios/%s.md names seed %s and shows the pinned runs exactly', (id, seed) => {
    const doc = readFileSync(join(import.meta.dirname, '../../docs/scenarios', `${id}.md`), 'utf8');
    expect(doc).toContain(`seed \`${seed}\``);
    for (const o of fixtureOutcomes(id, seed)) {
      expect(doc).toContain(`| ${LABEL[o.policy] ?? o.policy} | ${o.fills} | ${o.boughtUnits} | ${o.soldUnits} | ${o.finalPosition} | ${money(o.pnlMinor)} |`);
    }
  });
});
