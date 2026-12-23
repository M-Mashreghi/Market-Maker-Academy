import { describe, expect, it } from 'vitest';
import { playPolicy } from '../../app/referencePolicies';
import { memoryBackend, type StorageBackend } from '../../storage/backend';
import { findMode } from '../play/modes';
import { recordOfRun, serializeRecord, type ReplayRecord } from '../replay/replayRecord';
import { checksumOf, exportBundle, exportRun, MAX_BUNDLE_RUNS, MAX_IMPORT_BYTES, parseRunImport, RUN_FILE_FORMAT } from './runFile';
import { createRunStore, MAX_SAVED_RUNS, RUNS_KEY } from './runStore';
import { restoreRun } from './savedRuns';

const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');
const played = playPolicy(mode, 'runfile0001', { name: 'p', halfSpreadTicks: 3, size: 1, requoteEverySec: 10 });
const record = recordOfRun('classic-runfile0001', 'classic', played.result);
const asIndexedDb = (b: StorageBackend): StorageBackend => ({ ...b, kind: 'indexeddb' });
const withId = (r: ReplayRecord, i: number): ReplayRecord => ({ ...r, runId: `classic-run${String(i).padStart(9, '0')}` });

describe('run files (TASK-6.6.1, 6.6.2)', () => {
  it('export then import replays to the same result, digests and debrief numbers', () => {
    const text = exportRun(record);
    const file = JSON.parse(text) as Record<string, unknown>;
    expect(Object.keys(file)).toEqual(['format', 'formatVersion', 'note', 'checksum', 'record']);
    expect(file.format).toBe(RUN_FILE_FORMAT);
    // Exports say what they are (TASK-7.6.4).
    expect(file).toMatchObject({ formatVersion: '1.1', note: expect.stringMatching(/^Self-reported run record.*not a verified score\.$/) as unknown });
    expect(file.checksum).toBe(checksumOf(record));
    expect((file.record as ReplayRecord).actionLog.length).toBe(played.result.actionLog.length);
    const parsed = parseRunImport(text);
    if (!parsed.ok) throw new Error(parsed.problems.join('\n'));
    expect(parsed.runs).toHaveLength(1);
    const back = parsed.runs[0];
    if (back === undefined) throw new Error('run');
    expect(serializeRecord(back.record)).toBe(serializeRecord(record));
    expect(back.migrated).toBeNull();
    const restored = restoreRun(back.record);
    if (!restored.ok) throw new Error(restored.reason);
    expect(restored.run.result).toEqual(played.result);
    expect(restored.run.snapshot.events).toEqual(played.snapshot.events);
    expect(restored.run.snapshot.view.portfolio).toEqual(played.snapshot.view.portfolio);
    expect(restored.run.reveal).toEqual(played.reveal);
  });

  it('migrates a bare replay record (older shape) and reads bundles', () => {
    const bare = parseRunImport(serializeRecord(record));
    expect(bare.ok && bare.runs[0]?.migrated).toMatch(/bare replay record/);
    const bundle = parseRunImport(exportBundle([record, withId(record, 2)]));
    expect(bundle.ok && bundle.runs.map((r) => r.record.runId)).toEqual(['classic-runfile0001', 'classic-run000000002']);
  });

  it('rejects corrupt, tampered, unknown and oversize files with the reason, before saving anything', () => {
    const problems = (text: string) => {
      const p = parseRunImport(text);
      return p.ok ? [] : p.problems;
    };
    const file = JSON.parse(exportRun(record)) as { record: Record<string, unknown> } & Record<string, unknown>;
    expect(problems('{"format": ')).toEqual(['The file is not valid JSON.']);
    expect(problems('[]')).toEqual(['$: expected an object.']);
    expect(problems(JSON.stringify({ ...file, format: 'other' }))[0]).toMatch(/not a Market Maker Academy run file/);
    expect(problems(JSON.stringify({ ...file, formatVersion: 2 }))[0]).toMatch(/format version 2, made by a newer version/);
    expect(problems(JSON.stringify({ ...file, formatVersion: 0 }))[0]).toMatch(/at least 1/);
    expect(problems(JSON.stringify({ ...file, formatVersion: '2.0' }))[0]).toMatch(/format version 2, made by a newer version/);
    expect(problems(JSON.stringify({ ...file, formatVersion: 1.5 }))[0]).toMatch(/"formatVersion" must be/);
    expect(problems(JSON.stringify({ ...file, extra: 1 }))[0]).toMatch(/unexpected fields extra/);
    expect(problems(JSON.stringify({ ...file, record: { ...file.record, seed: 'otherseed01' } }))[0]).toMatch(/checksum does not match/);
    expect(problems(JSON.stringify({ ...file, record: { ...file.record, endedAtMs: -1 } })).join(' ')).toMatch(/record\.endedAtMs/);
    expect(problems(JSON.stringify({ ...file, record: { ...file.record, actionLog: 'x' } })).join(' ')).toMatch(/actionLog/);
    expect(problems(' '.repeat(MAX_IMPORT_BYTES + 1))[0]).toMatch(/larger than 4 MB, so it was not read/);
    const many = JSON.parse(exportBundle([record])) as { runs: unknown[] };
    expect(problems(JSON.stringify({ ...many, runs: Array.from({ length: MAX_BUNDLE_RUNS + 1 }, () => many.runs[0]) }))[0]).toMatch(/at most 20 are read/);
    expect(problems(JSON.stringify({ ...many, runs: [] }))).toEqual(['The bundle has no runs.']);
    expect(problems(JSON.stringify({ ...many, runs: [many.runs[0], { ...(many.runs[0] as object), checksum: '0'.repeat(64) }] }))).toEqual(['runs[1]: the checksum does not match the record, so the file was changed or damaged after export.']);
    // A well-formed record whose actions do not reproduce its digests passes parsing but fails the replay.
    const forged = { ...record, finalResultDigest: 'f'.repeat(64) };
    const parsed = parseRunImport(exportRun(forged));
    expect(parsed.ok).toBe(true);
    expect(restoreRun(forged)).toEqual({ ok: false, reason: 'Re-simulating the recorded actions gives a different result: the events match but the final result differs, so this replay is not trusted.' });
    expect(restoreRun({ ...record, engineVersion: '0.1.0' })).toMatchObject({ ok: false, reason: expect.stringMatching(/engine 0\.1\.0/) as unknown });
  });
});

describe('saved runs (TASK-6.6.3, 6.6.4)', () => {
  it('keeps the newest runs across reloads, one per run id, at most the limit', async () => {
    const backend = asIndexedDb(memoryBackend());
    const store = createRunStore({ backend });
    await store.ready;
    expect(store.storage()).toBe('saved');
    for (let i = 0; i < MAX_SAVED_RUNS + 3; i += 1) store.save(withId(record, i));
    store.save(withId(record, 5));
    await store.settled();
    expect(store.list()).toHaveLength(MAX_SAVED_RUNS);
    expect(store.list()[0]?.runId).toBe('classic-run000000005');
    const reloaded = createRunStore({ backend });
    await reloaded.ready;
    expect(reloaded.list().map((r) => r.runId)).toEqual(store.list().map((r) => r.runId));
    reloaded.remove('classic-run000000005');
    await reloaded.settled();
    expect(reloaded.find('classic-run000000005')).toBeNull();
  });

  it('on a full quota keeps the newer half, then falls back to memory for this tab', async () => {
    const inner = memoryBackend();
    let room = 5;
    const backend: StorageBackend = {
      kind: 'indexeddb',
      get: (k) => inner.get(k),
      delete: (k) => inner.delete(k),
      set: async (k, v) => {
        if ((v as { records: unknown[] }).records.length > room) throw new DOMException('full', 'QuotaExceededError');
        await inner.set(k, v);
      },
    };
    const store = createRunStore({ backend });
    await store.ready;
    for (let i = 0; i < 8; i += 1) store.save(withId(record, i));
    await store.settled();
    expect(store.list().map((r) => r.runId)).toEqual(['classic-run000000007', 'classic-run000000006', 'classic-run000000005', 'classic-run000000004']);
    expect(store.storage()).toBe('saved');
    room = 0;
    store.save(withId(record, 9));
    await store.settled();
    expect(store.storage()).toBe('memory');
  });

  it('skips damaged entries, leaves an unreadable value untouched, and clear-all deletes everything', async () => {
    const backend = asIndexedDb(memoryBackend());
    await backend.set(RUNS_KEY, { schemaVersion: 1, records: [record, { ...record, seed: 'BAD SEED' }, 'junk'] });
    const store = createRunStore({ backend });
    await store.ready;
    expect(store.list().map((r) => r.runId)).toEqual([record.runId]);
    expect(store.skipped()).toBe(2);
    await backend.set(RUNS_KEY, { schemaVersion: 9 });
    const future = createRunStore({ backend });
    await future.ready;
    expect(future.storage()).toBe('unreadable');
    future.save(record);
    await future.settled();
    expect(await backend.get(RUNS_KEY)).toEqual({ schemaVersion: 9 });
    await future.clear();
    expect(await backend.get(RUNS_KEY)).toBeUndefined();
    expect(future.list()).toEqual([]);
    expect(future.storage()).toBe('saved');
  });
});
