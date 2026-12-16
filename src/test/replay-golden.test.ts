import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION, replayRun } from '../core/sim';
import { GOLDEN_CASE_COUNT, GOLDEN_VARIANTS, runAllGoldenCases, runGoldenCase, type GoldenOutcome } from './replayGolden';

const FIXTURE = join(import.meta.dirname, 'replay-golden.json');

/** Regenerate only on purpose: `UPDATE_GOLDEN=1 npx vitest run src/test/replay-golden.test.ts`. */
const outcomes = runAllGoldenCases();
if (process.env.UPDATE_GOLDEN === '1') writeFileSync(FIXTURE, `${JSON.stringify({ generator: 'src/test/replayGolden.ts', cases: outcomes }, null, 2)}\n`);
const pinned = (JSON.parse(readFileSync(FIXTURE, 'utf8')) as { cases: GoldenOutcome[] }).cases;

describe('seeded replay golden cases', () => {
  it(`pins ${GOLDEN_CASE_COUNT} cases covering every variant, actions, rejections, fills and early finishes`, () => {
    expect(pinned).toHaveLength(GOLDEN_CASE_COUNT);
    expect(new Set(pinned.map((c) => c.variant))).toEqual(new Set(GOLDEN_VARIANTS.map((v) => v.name)));
    expect(pinned.filter((c) => c.actions > 0).length).toBeGreaterThan(70);
    expect(pinned.filter((c) => c.rejections > 0).length).toBeGreaterThan(10);
    expect(pinned.filter((c) => c.playerFills > 0).length).toBeGreaterThan(30);
    expect(pinned.filter((c) => c.endedAtMs < 90_000).length).toBeGreaterThan(10);
  });

  it.each(Array.from({ length: GOLDEN_CASE_COUNT }, (_, i) => i))('case %i reproduces its pinned digests live and from its action log', (i) => {
    const outcome = outcomes[i];
    expect(outcome).toEqual(pinned[i]);
    expect(outcome?.replayEventDigest).toBe(outcome?.finalEventDigest);
    expect(outcome?.replayResultDigest).toBe(outcome?.finalResultDigest);
  });

  it('repeats identically when run again in the same process', () => {
    expect(runGoldenCase(7)).toEqual(outcomes[7]);
  });

  it('rejects a replay with a different engine version or a tampered action log', () => {
    const variant = GOLDEN_VARIANTS[0];
    if (variant === undefined) throw new Error('no variant');
    const base = { scenario: variant.scenario, seed: 's', engineVersion: ENGINE_VERSION, endedAtMs: 120_000, endTapeCursor: 0 };
    const code = (r: ReturnType<typeof replayRun>) => ('code' in r ? r.code : 'ok');
    expect(code(replayRun({ ...base, engineVersion: '9.9.9', actionLog: [] }))).toBe('VERSION_MISMATCH');
    const action = { seq: 0, virtualTimestamp: 5_000, kind: 'cancel' as const, payload: { tapeCursor: 3, orderId: 'x' } };
    expect(code(replayRun({ ...base, actionLog: [{ ...action, seq: 1 }] }))).toBe('CORRUPTED_REPLAY');
    expect(code(replayRun({ ...base, actionLog: [{ ...action, payload: { tapeCursor: 999_999, orderId: 'x' } }] }))).toBe('CORRUPTED_REPLAY');
    // Time 5 s is later than tape item 3, which a live run could never have produced.
    expect(code(replayRun({ ...base, actionLog: [action] }))).toBe('CORRUPTED_REPLAY');
    expect(code(replayRun({ ...base, actionLog: [] }))).toBe('CORRUPTED_REPLAY');
  });
});
