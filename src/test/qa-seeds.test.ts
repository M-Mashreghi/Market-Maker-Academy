/**
 * Stable QA seeds (TASK-4.6.4): three seeds per registered scenario whose
 * no-action runs are pinned by digest, so a tester can open the same market
 * from the same run link on any build with this engine version, and every
 * scenario is played from start to finish through the app's own run setup.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGameAdapter } from '../app/gameAdapter';
import { ENGINE_VERSION } from '../core/sim';
import { GAME_MODES } from '../features/play/modes';
import { startRunFromId } from '../features/play/runSetup';
import { FIXTURES } from './scenarioFixtures';
import { playPolicy } from './scenarioPolicies';

const FILE = join(import.meta.dirname, 'qa-seeds.json');
type Pinned = Record<string, { seed: string; runLink: string; finalEventDigest: string; finalResultDigest: string }[]>;

export const qaSeeds = (scenarioId: string): string[] => [FIXTURES[scenarioId]?.seed ?? `qa${scenarioId.toLowerCase()}seed0`, `qa${scenarioId.toLowerCase()}seed1`, `qa${scenarioId.toLowerCase()}seed2`];

function idleRun(modeId: string, seed: string) {
  const mode = GAME_MODES.find((m) => m.id === modeId);
  const run = startRunFromId(`${modeId}-${seed}`);
  if (mode === undefined || 'error' in run) throw new Error(`cannot start ${modeId}-${seed}`);
  const adapter = createGameAdapter(run.api, run.state, { latencyMs: mode.latencyMs });
  adapter.advanceTo(mode.scenario.durationVirtualSec * 1_000);
  return { view: adapter.getView(), result: adapter.finish() };
}

describe('QA seeds', () => {
  const actual: Pinned = Object.fromEntries(
    GAME_MODES.map((m) => [
      m.scenario.id,
      qaSeeds(m.scenario.id).map((seed) => {
        const { result } = idleRun(m.id, seed);
        return { seed, runLink: `#/play/${m.id}-${seed}`, finalEventDigest: result.finalEventDigest, finalResultDigest: result.finalResultDigest };
      }),
    ]),
  );
  if (process.env.UPDATE_GOLDEN === '1') writeFileSync(FILE, `${JSON.stringify(actual, null, 2)}\n`);

  it('cover ten registered scenarios, S01 to S10, with three valid run links each', () => {
    expect(Object.keys(actual).sort()).toEqual(['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09', 'S10']);
    for (const runs of Object.values(actual)) {
      expect(runs).toHaveLength(3);
      for (const r of runs) expect(r.seed).toMatch(/^[a-z0-9]{8,32}$/);
    }
  });

  it(`reproduce the pinned digests on engine ${ENGINE_VERSION}`, () => {
    expect(actual).toEqual(JSON.parse(readFileSync(FILE, 'utf8')) as Pinned);
  });

  it('are listed with their run links in docs/QA_SEEDS.md', () => {
    const doc = readFileSync(join(import.meta.dirname, '../../docs/QA_SEEDS.md'), 'utf8');
    for (const [id, runs] of Object.entries(actual)) for (const r of runs) expect(doc).toContain(`| ${id} | \`${r.seed}\` | \`${r.runLink}\` |`);
  });

  it.each(GAME_MODES.map((m) => [m.scenario.id, m.id]))('%s (%s): a quoting player completes every QA seed from start to finish', (id, modeId) => {
    const mode = GAME_MODES.find((m) => m.id === modeId);
    if (mode === undefined) throw new Error(modeId);
    for (const seed of qaSeeds(id)) {
      const { result, snapshot } = playPolicy(mode, seed, { name: 'qa', halfSpreadTicks: 3, size: 2, requoteEverySec: 10, inventoryBand: 6 });
      expect(snapshot.view.status).toBe('finished');
      expect(snapshot.events.at(-1)?.type).toBe('run_finished');
      expect(result.endedAtMs).toBe(mode.scenario.durationVirtualSec * 1_000);
      expect(result.fillCount).toBeGreaterThan(0);
    }
  });
});
