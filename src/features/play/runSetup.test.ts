import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '../../core/sim';
import { GAME_MODES } from './modes';
import { newSeed, parseRunId, runIdFor, SEED_LENGTH, startRunFromId } from './runSetup';

const bytes = (values: number[]) => () => Uint8Array.from(values);

describe('run setup', () => {
  it('turns random bytes into a fixed-length hex seed', () => {
    expect(newSeed(bytes([0, 1, 15, 16, 255, 171]))).toBe('00010f10ffab');
    expect(newSeed(bytes([0, 1, 15, 16, 255, 171]))).toHaveLength(SEED_LENGTH);
    expect(() => newSeed(bytes([1, 2]))).toThrow(/wrong number of bytes/);
  });

  it('round-trips every mode through its run id', () => {
    for (const mode of GAME_MODES) {
      const parsed = parseRunId(runIdFor(mode.id, '3f9a0c2b7d1e'));
      expect(parsed.ok && parsed.mode.id).toBe(mode.id);
      expect(parsed.ok && parsed.seed).toBe('3f9a0c2b7d1e');
    }
  });

  it.each([
    ['classic', /mode name, a dash and a seed/],
    ['poker-3f9a0c2b7d1e', /does not exist/],
    ['classic-short', /8 to 32 lower-case/],
    ['classic-3F9A0C2B7D1E', /8 to 32 lower-case/],
    ['classic-3f9a_0c2b7d1e', /8 to 32 lower-case/],
  ])('rejects %j with an actionable message', (runId, message) => {
    const parsed = parseRunId(runId);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.message).toMatch(message);
  });

  it('records mode, scenario version, engine version and seed, and starts the first round', () => {
    const run = startRunFromId('informed-00010f10ffab');
    if ('error' in run) throw new Error(run.error);
    expect(run.metadata).toEqual({
      runId: 'informed-00010f10ffab',
      modeId: 'informed',
      modeTitle: 'Informed Traders',
      scenarioId: 'S04',
      scenarioVersion: 3,
      scenarioSchemaVersion: 2,
      engineVersion: ENGINE_VERSION,
      seed: '00010f10ffab',
    });
    const view = run.api.getPlayerView(run.state);
    expect(view.status).toBe('running');
    expect(view.scenarioId).toBe('S04');
  });

  it('rebuilds exactly the same market from the same run id', () => {
    const a = startRunFromId('storm-0123456789ab');
    const b = startRunFromId('storm-0123456789ab');
    const c = startRunFromId('storm-0123456789ac');
    if ('error' in a || 'error' in b || 'error' in c) throw new Error('start');
    const at = (r: typeof a) => r.api.getPlayerView(r.api.advanceUntil(r.state, 30_000).state);
    expect(at(a)).toEqual(at(b));
    expect(at(a)).not.toEqual(at(c));
  });

  it('returns the parse message instead of a run for a bad id', () => {
    expect(startRunFromId('classic-x')).toEqual({ error: expect.stringMatching(/8 to 32/) });
  });
});
