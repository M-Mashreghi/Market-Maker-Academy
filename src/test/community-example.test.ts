import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { playPolicy } from '../app/referencePolicies';
import { parseScenarioImport } from '../features/community/scenarioImport';

/**
 * TASK-9.6.4: the worked community scenario in examples/community imports
 * through the same checks the app runs, plays to the end, keeps its limits,
 * and gives the same result for the same seed. CONTRIBUTING.md points to it.
 */
const text = readFileSync(join(import.meta.dirname, '..', '..', 'examples', 'community', 'scenario-S90-quiet-open.json'), 'utf8');

describe('worked community scenario example (examples/community)', () => {
  const imported = parseScenarioImport(text);
  if (!imported.ok) throw new Error(imported.problems.join('\n'));
  const { mode, scenario } = imported;

  it('imports with no problems and is not a shipped scenario', () => {
    expect(scenario.id).toBe('S90');
    expect(mode.id).toBe('quietopen');
  });

  it('plays to the end within its limits for several seeds, deterministically', () => {
    for (const seed of ['example01', 'example02', 'example03']) {
      for (const halfSpreadTicks of [2, 6]) {
        const policy = { name: `half${halfSpreadTicks}`, halfSpreadTicks, size: 1, requoteEverySec: 10 };
        const a = playPolicy(mode, seed, policy);
        const b = playPolicy(mode, seed, policy);
        expect(a.result.finalResultDigest).toBe(b.result.finalResultDigest);
        expect(a.result.endedAtMs).toBe(scenario.durationVirtualSec * 1_000);
        expect(Math.abs(a.snapshot.view.portfolio.position as number)).toBeLessThanOrEqual(scenario.portfolio.maxAbsInventory);
      }
    }
  });

  it('is refused once edited to contain a link or to exceed community limits', () => {
    expect(parseScenarioImport(text.replace('Quiet Open', 'See https://example.com')).ok).toBe(false);
    expect(parseScenarioImport(text.replace('"durationVirtualSec": 120', '"durationVirtualSec": 900')).ok).toBe(false);
  });
});
