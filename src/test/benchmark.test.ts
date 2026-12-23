import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { playPolicy } from '../app/referencePolicies';
import { PLAYER_ACTOR_ID } from '../core/types';
import { GAME_MODES, findMode } from '../features/play/modes';
import { BOTS, compareWithBenchmarks, IDLE_BOT, INVENTORY_BOT, MIN_BAND_TICKS, normalize, PASSIVE_BOT, runBot, scoreVector, type ScoreVector } from '../features/benchmark/bots';

const FILE = join(import.meta.dirname, 'benchmark-vectors.json');
const SEED = 'bench0000001';
const vectors = Object.fromEntries(
  GAME_MODES.map((mode) => [
    mode.id,
    Object.fromEntries([IDLE_BOT, ...BOTS].map((bot) => {
      const r = runBot(mode, SEED, bot);
      return [bot === IDLE_BOT ? 'idle' : bot.id, scoreVector(r.events, r.samples, r.result, mode.scenario)];
    })),
  ]),
);

describe('reference bots (TASK-6.3)', () => {
  it('the same version gives identical score vectors (pinned for every scenario; regenerate only on purpose with UPDATE_GOLDEN=1)', () => {
    if (process.env.UPDATE_GOLDEN === '1') writeFileSync(FILE, `${JSON.stringify(vectors, null, 2)}\n`);
    expect(vectors).toEqual(JSON.parse(readFileSync(FILE, 'utf8')));
    const mode = findMode('classic');
    if (mode === undefined) throw new Error('classic');
    const again = runBot(mode, SEED, INVENTORY_BOT);
    expect(scoreVector(again.events, again.samples, again.result, mode.scenario)).toEqual(vectors.classic?.inventory);
  });

  it('both bots trade and the inventory-aware bot holds less risk than the fixed-spread bot on most markets', () => {
    let calmer = 0;
    for (const mode of GAME_MODES) {
      const v = vectors[mode.id] as Record<string, ScoreVector>;
      expect(runBot(mode, SEED, PASSIVE_BOT).result.fillCount, mode.id).toBeGreaterThan(0);
      if ((v.inventory?.maxAbsChange ?? 0) <= (v.passive?.maxAbsChange ?? 0)) calmer += 1;
      expect(v.inventory?.maxAbsChange, mode.id).toBeLessThanOrEqual(5);
      expect(v.idle).toMatchObject({ maxAbsChange: 0, averageAbsChange: 0, quoteAvailability: 0 });
    }
    expect(calmer).toBeGreaterThanOrEqual(GAME_MODES.length - 1);
  });

  it('cannot use hidden or future information', () => {
    for (const mode of GAME_MODES) {
      const full = runBot(mode, SEED, INVENTORY_BOT);
      // Decisions read the public view only: no hidden event is in any view, and re-deciding from the same view gives the same commands.
      for (const [n, d] of full.decisions.entries()) {
        for (const e of d.view.recentEvents) expect(e.visibility.scope === 'public' || (e.visibility.scope === 'actor' && e.visibility.actorId === PLAYER_ACTOR_ID), mode.id).toBe(true);
        expect(INVENTORY_BOT.decide(d.view, mode.scenario.portfolio.initialInventory, n), mode.id).toEqual(d.actions);
      }
      // No future: ending the session at 60 s gives exactly the same decisions up to then.
      const cut = runBot(mode, SEED, INVENTORY_BOT, 60_000);
      const before = full.decisions.filter((d) => d.view.now < 60_000);
      expect(cut.decisions, mode.id).toEqual(before);
    }
  });
});

describe('normalization (TASK-6.3.4)', () => {
  const mode = findMode('classic');
  if (mode === undefined) throw new Error('classic');
  const v = (pnlMinor: number, maxAbsChange = 0, quoteAvailability = 0): ScoreVector => ({ pnlMinor, maxAbsChange, averageAbsChange: 0, quoteAvailability });
  const tick = mode.scenario.asset.tickValueMinor;

  it('places the result between doing nothing (0) and the better bot (1), and scales exposure by the limit', () => {
    const n = normalize(v(150, 6, 0.4), v(100), [v(200), v(300)], mode.scenario);
    expect(n.resultPosition).toEqual({ available: true, value: 0.25 });
    expect(n.exposureShareOfLimit).toBe(6 / mode.scenario.portfolio.maxAbsInventory);
    expect(n.quoteAvailability).toBe(0.4);
    expect(normalize(v(-100), v(100), [v(300)], mode.scenario).resultPosition).toEqual({ available: true, value: -1 });
  });

  it('refuses to scale when the bots barely beat doing nothing', () => {
    const n = normalize(v(500), v(100), [v(100 + MIN_BAND_TICKS * tick - 1)], mode.scenario);
    expect(n.resultPosition.available).toBe(false);
    expect(normalize(v(500), v(100), [], mode.scenario).resultPosition.available).toBe(false);
  });

  it('compares a real player run on the same seed and end time, deterministically', () => {
    const run = playPolicy(mode, SEED, { name: 'p', halfSpreadTicks: 2, size: 2, requoteEverySec: 5 });
    const a = compareWithBenchmarks(mode, { events: run.snapshot.events, samples: run.snapshot.samples, result: run.result });
    const b = compareWithBenchmarks(mode, { events: run.snapshot.events, samples: run.snapshot.samples, result: run.result });
    expect(a).toEqual(b);
    expect(a.player.pnlMinor).toBe(run.result.valuation.pnlMinor);
    expect(a.idle).toEqual(vectors.classic?.idle);
    expect(a.bots.map((x) => x.vector)).toEqual([vectors.classic?.passive, vectors.classic?.inventory]);
  });
});
