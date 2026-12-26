import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { playPolicy } from '../app/referencePolicies';
import { findMode } from '../features/play/modes';
import { recordOfRun } from '../features/replay/replayRecord';
import { exportRun, parseRunImport } from '../features/runs/runFile';
import { restoreRun } from '../features/runs/savedRuns';

/**
 * TASK-9.5.2: the v1 golden demo. A fixed seed played by a fixed reference
 * policy (quote 2 ticks either side, 1 unit, requote every 10 s) in Classic,
 * exported as a normal run file. Anyone can import it (My progress → Saved
 * runs) and watch the replay; the digests prove it is the same run. Refresh
 * on purpose with UPDATE_GOLDEN=1 after an intended engine change.
 */
const FILE = join(import.meta.dirname, '..', '..', 'examples', 'demo', 'mma-run-classic-demo00v1.json');
const SUMMARY = join(import.meta.dirname, '..', '..', 'examples', 'demo', 'summary.json');

describe('golden demo run (TASK-9.5.2)', () => {
  const mode = findMode('classic');
  if (mode === undefined) throw new Error('classic');
  const played = playPolicy(mode, 'demo00v1', { name: 'demo', halfSpreadTicks: 2, size: 1, requoteEverySec: 10 });
  const record = recordOfRun('classic-demo00v1', 'classic', played.result);
  const summary = {
    runId: record.runId,
    scenario: `${record.scenarioId} v${record.scenarioVersion}`,
    engineVersion: record.engineVersion,
    seed: record.seed,
    actions: record.actionLog.length,
    fills: played.snapshot.view.myFills.length,
    finalEventDigest: record.finalEventDigest,
    finalResultDigest: record.finalResultDigest,
  };

  it('is pinned in examples/demo and replays to the same digests', () => {
    if (process.env.UPDATE_GOLDEN === '1' || !existsSync(FILE)) {
      writeFileSync(FILE, exportRun(record));
      writeFileSync(SUMMARY, `${JSON.stringify(summary, null, 2)}\n`);
    }
    const text = readFileSync(FILE, 'utf8');
    expect(text).toBe(exportRun(record));
    expect(JSON.parse(readFileSync(SUMMARY, 'utf8'))).toEqual(summary);
    const parsed = parseRunImport(text);
    if (!parsed.ok) throw new Error(parsed.problems.join('\n'));
    const restored = restoreRun(parsed.runs[0]!.record);
    if (!restored.ok) throw new Error(restored.reason);
    expect(restored.run.result).toEqual(played.result);
    expect(summary.fills).toBeGreaterThan(0);
  });

  it('a tampered copy is refused', () => {
    const file = JSON.parse(readFileSync(FILE, 'utf8')) as { record: { seed: string } };
    expect(file.record.seed).toBe('demo00v1');
    file.record.seed = 'demo00v2';
    const text = JSON.stringify(file);
    const parsed = parseRunImport(text);
    const restored = parsed.ok ? restoreRun(parsed.runs[0]!.record) : { ok: false as const };
    expect(restored.ok).toBe(false);
  });
});
