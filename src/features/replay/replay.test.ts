import { describe, expect, it } from 'vitest';
import { createGameAdapter } from '../../app/gameAdapter';
import { playPolicy, type QuotePolicy } from '../../app/referencePolicies';
import { createEngine, digestOf, isRejection } from '../../core/sim';
import type { OrderId, PriceTicks, Quantity } from '../../core/types';
import { GAME_MODES, findMode } from '../play/modes';
import { parseRecord, recordOfRun, serializeRecord, type ReplayRecord } from './replayRecord';
import { buildTimeline, frameAt } from './timeline';

const QUOTER: QuotePolicy = { name: 'quoter', halfSpreadTicks: 3, size: 1, requoteEverySec: 10, inventoryBand: 4 };
const classic = findMode('classic');
if (classic === undefined) throw new Error('classic');

function recorded(modeId = 'classic', seed = 'replay0001') {
  const mode = findMode(modeId);
  if (mode === undefined) throw new Error(modeId);
  const run = playPolicy(mode, seed, QUOTER);
  return { run, record: recordOfRun(`${modeId}-${seed}`, modeId, run.result) };
}

describe('replay records (TASK-6.1.1, 6.1.4)', () => {
  it('store the versioned seed, scenario, engine version, actions, end and digests', () => {
    const { run, record } = recorded();
    expect(record).toMatchObject({
      schemaVersion: 1,
      runId: 'classic-replay0001',
      modeId: 'classic',
      scenarioId: classic.scenario.id,
      scenarioVersion: classic.scenario.version,
      engineVersion: createEngine().engineVersion,
      seed: 'replay0001',
      endedAtMs: run.result.endedAtMs,
      endTapeCursor: run.result.endTapeCursor,
      finalResultDigest: run.result.finalResultDigest,
    });
    expect(record.actionLog.length).toBeGreaterThan(10);
    expect(parseRecord(serializeRecord(record))).toEqual({ ok: true, record });
  });

  it('serialize to the same text whatever the key order or object identity', () => {
    const { record } = recorded();
    const text = serializeRecord(record);
    const shuffled = Object.fromEntries(Object.entries(structuredClone(record)).reverse()) as unknown as ReplayRecord;
    expect(serializeRecord(shuffled)).toBe(text);
    const parsed = parseRecord(JSON.parse(text));
    if (!parsed.ok) throw new Error(parsed.problems.join('\n'));
    expect(serializeRecord(parsed.record)).toBe(text);
    // Recording the same run twice gives byte-identical text.
    expect(serializeRecord(recorded().record)).toBe(text);
    expect(text).not.toMatch(/\s/);
  });
});

describe('deterministic re-simulation (TASK-6.1.2)', () => {
  it('reproduces final equity, fills and digests for every mode, including delayed commands', () => {
    for (const mode of GAME_MODES) {
      const { run, record } = recorded(mode.id, 'replay0002');
      const t = buildTimeline(record);
      if (!t.ok) throw new Error(`${mode.id}: ${t.reason}`);
      expect(t.result.finalResultDigest, mode.id).toBe(run.result.finalResultDigest);
      expect(t.result.valuation.equityMinor, mode.id).toBe(run.result.valuation.equityMinor);
      expect(t.result.fillCount, mode.id).toBe(run.result.fillCount);
      expect(t.fills, mode.id).toHaveLength(run.result.fillCount);
      const last = t.frames[t.frames.length - 1];
      expect(last?.status, mode.id).toBe('finished');
      expect(last?.fillCount, mode.id).toBe(run.result.fillCount);
      expect(digestOf(t.events.filter((e) => e.type === 'fill').map((e) => (e.type === 'fill' ? e.fill : null))), mode.id).toBe(digestOf(run.snapshot.view.myFills));
      expect(last?.portfolio, mode.id).toEqual(run.result.finalPortfolio);
      expect(last?.markTicks, mode.id).toBe(run.result.valuation.markTicks);
    }
  });

  it('frames are checkpoints in time order, one per step and one per action, with fills linked to the first frame that shows them', () => {
    const { record } = recorded();
    const t = buildTimeline(record, 1_000);
    if (!t.ok) throw new Error(t.reason);
    const times = t.frames.map((f) => f.atMs);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(t.frames.filter((f) => f.actionIndex !== null)).toHaveLength(record.actionLog.length);
    expect(t.frames.length).toBeGreaterThanOrEqual(Math.floor(record.endedAtMs / 1_000));
    for (const f of t.fills) {
      expect(t.frames[f.frameIndex]?.fillCount).toBeGreaterThanOrEqual(f.number);
      expect(t.frames[f.frameIndex - 1]?.fillCount ?? 0).toBeLessThan(f.number);
      expect(t.frames[f.frameIndex]?.atMs).toBeGreaterThanOrEqual(f.atMs);
    }
    expect(frameAt(t.frames, -1)).toBe(0);
    expect(frameAt(t.frames, 10_500)).toBe(t.frames.map((f) => f.atMs <= 10_500).lastIndexOf(true));
    expect(frameAt(t.frames, 1e12)).toBe(t.frames.length - 1);
    // Building twice gives the same frames.
    const again = buildTimeline(record, 1_000);
    expect(again.ok && digestOf(again.frames.map((f) => [f.atMs, f.fillCount, f.markTicks, f.portfolio]))).toBe(digestOf(t.frames.map((f) => [f.atMs, f.fillCount, f.markTicks, f.portfolio])));
  });

  it('reproduces a session the player ended early', () => {
    const api = createEngine(classic.engineOptions);
    const created = api.createRun(classic.scenario, 'replay0003');
    if (isRejection(created)) throw new Error(created.code);
    const adapter = createGameAdapter(api, api.start(created).state);
    adapter.advanceTo(2_000);
    adapter.dispatch({ kind: 'place_limit', orderId: 'b1' as OrderId, side: 'buy', priceTicks: (adapter.getView().markTicks - 1) as PriceTicks, quantity: 2 as Quantity });
    adapter.advanceTo(31_500);
    adapter.dispatch({ kind: 'place_market', orderId: 'm1' as OrderId, side: 'sell', quantity: 1 as Quantity });
    adapter.advanceTo(40_250);
    adapter.end();
    const result = adapter.finish();
    expect(result.endedAtMs).toBe(40_250);
    const t = buildTimeline(recordOfRun('classic-replay0003', 'classic', result));
    if (!t.ok) throw new Error(t.reason);
    expect(t.result.finalResultDigest).toBe(result.finalResultDigest);
    expect(t.frames[t.frames.length - 1]?.atMs).toBe(40_250);
  });

  it('refuses a record that does not reproduce, with a reason', () => {
    const { record } = recorded();
    const tampered = (patch: Partial<ReplayRecord>) => buildTimeline({ ...record, ...patch } as ReplayRecord);
    // Each digest failure names where the replay first differs (TASK-6.7.6).
    expect(tampered({ finalResultDigest: '0'.repeat(64) })).toEqual({ ok: false, reason: 'Re-simulating the recorded actions gives a different result: the events match but the final result differs, so this replay is not trusted.' });
    expect(tampered({ finalEventDigest: '0'.repeat(64) })).toEqual({ ok: false, reason: 'Re-simulating the recorded actions gives a different result: the events differ from the recorded run, so this replay is not trusted.' });
    expect(tampered({ initialStateDigest: '0'.repeat(64) })).toMatchObject({ ok: false, reason: expect.stringMatching(/^The starting market does not match the record/) });
    expect(tampered({ seed: 'replay9999' })).toMatchObject({ ok: false, reason: expect.stringMatching(/^The starting market does not match|does not fit this market/) });
    expect(tampered({ engineVersion: '9.9.9' })).toEqual({ ok: false, reason: `This replay was recorded with engine 9.9.9; this app runs engine ${createEngine().engineVersion}.` });
    expect(tampered({ scenarioVersion: 99 })).toMatchObject({ ok: false, reason: expect.stringMatching(/version 99/) });
    expect(tampered({ modeId: 'nope' })).toEqual({ ok: false, reason: 'This replay is for a game mode that does not exist here (nope).' });
    const moved = record.actionLog.map((a, i) => (i === 3 ? { ...a, payload: { ...a.payload, quantity: 2 } } : a));
    expect(tampered({ actionLog: moved })).toMatchObject({ ok: false });
    expect(tampered({ actionLog: moved })).toMatchObject({ ok: false, reason: expect.stringMatching(/events differ|does not fit this market/) });
    expect(tampered({ endedAtMs: 10 ** 9 })).toMatchObject({ ok: false, reason: expect.stringMatching(/after the 120000 ms session/) });
  });
});

describe('malformed logs fail safely (TASK-6.1 acceptance)', () => {
  const base = () => structuredClone(recorded().record) as unknown as Record<string, unknown> & { actionLog: Record<string, unknown>[] };
  const problems = (v: unknown) => {
    const r = parseRecord(v);
    return r.ok ? [] : r.problems;
  };

  it('names the failing field for each kind of damage', () => {
    expect(problems('{not json')).toEqual(['$: not valid JSON']);
    expect(problems('x'.repeat(2 * 1024 * 1024 + 1))).toEqual(['$: the record is larger than 2097152 bytes']);
    expect(problems([])).toEqual(['$: expected an object, found array']);
    let r = base();
    r.schemaVersion = 2;
    expect(problems(r)).toEqual(['$.schemaVersion: expected 1 (this app reads replay records v1), found number 2']);
    r = base();
    delete r.seed;
    r.extra = 1;
    expect(problems(r)).toEqual(['$: unexpected property "extra"', '$: missing required property "seed"']);
    r = base();
    r.finalResultDigest = 'abc';
    r.endedAtMs = -1;
    expect(problems(r)).toEqual(['$.endedAtMs: expected a whole number of milliseconds within a day, found number -1', '$.finalResultDigest: expected 64 lower-case hex characters, found string "abc"']);
    r = base();
    r.actionLog[2] = { ...r.actionLog[2], seq: 7 };
    expect(problems(r)).toContain('$.actionLog[2].seq: expected 2 (actions are numbered from 0 without gaps), found number 7');
    r = base();
    r.actionLog[1] = { ...r.actionLog[1], kind: 'withdraw_cash' };
    expect(problems(r)).toContain('$.actionLog[1].kind: expected place_limit, place_market or cancel, found string "withdraw_cash"');
    r = base();
    r.actionLog[3] = { ...r.actionLog[3], virtualTimestamp: 0 };
    expect(problems(r)[0]).toMatch(/^\$\.actionLog\[3\]\.virtualTimestamp: expected a whole number of milliseconds, not before \d+, found number 0$/);
    r = base();
    r.actionLog[0] = { ...r.actionLog[0], payload: { ...(r.actionLog[0]?.payload as object), script: 'alert(1)' } };
    expect(problems(r)).toContain('$.actionLog[0].payload: unexpected property "script"');
    r = base();
    r.actionLog[0] = { ...r.actionLog[0], payload: { ...(r.actionLog[0]?.payload as object), quantity: { nested: true } } };
    expect(problems(r)).toContain('$.actionLog[0].payload.quantity: expected a number, short text or null, found object [object Object]');
    r = base();
    r.actionLog = Array.from({ length: 50_001 }, () => ({}));
    expect(problems(r)).toEqual(['$.actionLog: at most 50000 actions, found 50001']);
  });

  it('fuzzed records never throw: each is refused by the parser or by the re-simulation, or reproduces exactly', () => {
    const { record } = recorded();
    const text = serializeRecord(record);
    let seed = 12345;
    const rand = (n: number) => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed % n;
    };
    let reproduced = 0;
    for (let i = 0; i < 60; i += 1) {
      const chars = [...text];
      for (let k = 0; k < 3; k += 1) chars[rand(chars.length)] = '0123456789"{}[],:-ax'[rand(20)] ?? '0';
      const parsed = parseRecord(chars.join(''));
      if (!parsed.ok) {
        expect(parsed.problems.length).toBeGreaterThan(0);
        continue;
      }
      const t = buildTimeline(parsed.record);
      if (t.ok) {
        reproduced += 1;
        expect(t.result.finalResultDigest).toBe(record.finalResultDigest);
      } else expect(t.reason.length).toBeGreaterThan(10);
    }
    expect(reproduced).toBeLessThan(60);
  });
});
