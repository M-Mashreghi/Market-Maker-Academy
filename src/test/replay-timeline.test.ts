/**
 * The replay timeline (TASK-6.1.2) against all 100 pinned golden cases: every
 * cadence (16 ms chunks, single tape items, pauses), rejections and early
 * finishes. It must give exactly the result of `replayRun` and the live run,
 * end on the final account, and carry only player-visible events.
 */
import { describe, expect, it } from 'vitest';
import { replayRun, replayTimeline, type ReplayInput } from '../core/sim';
import { PLAYER_ACTOR_ID } from '../core/types';
import { GOLDEN_CASE_COUNT, playGoldenCase } from './replayGolden';

describe('replay timeline over the golden cases', () => {
  it.each(Array.from({ length: GOLDEN_CASE_COUNT }, (_, i) => i))('case %i: same result as the live run and replayRun, public frames only', (i) => {
    const { variant, seed, result } = playGoldenCase(i);
    const input: ReplayInput = { scenario: variant.scenario, seed, engineVersion: result.engineVersion, actionLog: result.actionLog, endedAtMs: result.endedAtMs, endTapeCursor: result.endTapeCursor };
    const t = replayTimeline(input, 1_000, variant.options);
    if ('code' in t) throw new Error(t.code);
    const replay = replayRun(input, variant.options);
    if ('code' in replay) throw new Error(replay.code);
    expect(t.result).toEqual(result);
    expect(t.result.finalResultDigest).toBe(replay.finalResultDigest);
    const times = t.frames.map((f) => f.atMs);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(t.frames.filter((f) => f.actionIndex !== null).map((f) => f.actionIndex)).toEqual(result.actionLog.map((_, k) => k));
    const last = t.frames[t.frames.length - 1];
    expect(last?.status).toBe('finished');
    expect(last?.atMs).toBe(result.endedAtMs);
    expect(last?.portfolio).toEqual(result.finalPortfolio);
    expect(last?.markTicks).toBe(result.valuation.markTicks);
    expect(last?.fillCount).toBe(result.fillCount);
    expect(last?.eventCount).toBe(t.events.length);
    for (const e of t.events) expect(e.visibility.scope === 'public' || (e.visibility.scope === 'actor' && e.visibility.actorId === PLAYER_ACTOR_ID)).toBe(true);
    expect(t.events.some((e) => e.type === 'fair_value_update' && e.visibility.scope !== 'public')).toBe(false);
    expect(t.events.map((e) => e.seq)).toEqual(t.events.map((_, k) => k));
  });

  it('refuses bad steps and versions', () => {
    const { variant, seed, result } = playGoldenCase(3);
    const input = { scenario: variant.scenario, seed, engineVersion: result.engineVersion, actionLog: result.actionLog, endedAtMs: result.endedAtMs, endTapeCursor: result.endTapeCursor };
    expect(replayTimeline(input, 0, variant.options)).toMatchObject({ code: 'INVALID_STEP' });
    expect(replayTimeline({ ...input, engineVersion: '9.9.9' }, 1_000, variant.options)).toMatchObject({ code: 'VERSION_MISMATCH' });
    expect(replayTimeline({ ...input, endTapeCursor: input.endTapeCursor + 1 }, 1_000, variant.options)).toMatchObject({ code: 'CORRUPTED_REPLAY' });
  });
});
