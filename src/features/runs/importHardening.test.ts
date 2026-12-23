import { describe, expect, it } from 'vitest';
import { playPolicy } from '../../app/referencePolicies';
import { createMemoryProgress, createProgressStore, PROGRESS_KEY } from '../../content/progress';
import { deriveStream, nextIntBelow, type PrngState } from '../../core/engine/prng';
import { memoryBackend } from '../../storage/backend';
import { findMode } from '../play/modes';
import { MAX_JSON_DEPTH, parseRecord, recordOfRun, scanJsonText, serializeRecord, type ReplayRecord } from '../replay/replayRecord';
import { exportRun, MAX_IMPORT_BYTES, parseRunImport, runFileOf } from './runFile';
import { createRunStore, RUNS_KEY } from './runStore';
import { restoreRun } from './savedRuns';

const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');
const played = playPolicy(mode, 'harden00001', { name: 'p', halfSpreadTicks: 3, size: 1, requoteEverySec: 10 });
const record = recordOfRun('classic-harden00001', 'classic', played.result);
const canonical = serializeRecord(record);
const refusal = (text: string) => {
  const p = parseRunImport(text);
  return p.ok ? null : p.problems.join(' | ');
};
const fileWith = (patch: Record<string, unknown>) => JSON.stringify({ ...runFileOf(record), ...patch });
const recordWith = (patch: Record<string, unknown>) => serializeRecord({ ...record, ...patch } as ReplayRecord);

describe('import limits before and while parsing (TASK-6.7.2)', () => {
  it('measures the size in UTF-8 bytes and refuses deep nesting before parsing', () => {
    const wide = `"${'€'.repeat(Math.ceil(MAX_IMPORT_BYTES / 3) + 10)}"`;
    expect(wide.length).toBeLessThan(MAX_IMPORT_BYTES);
    expect(refusal(wide)).toMatch(/larger than 4 MB/);
    const nest = (n: number) => `${'['.repeat(n)}${']'.repeat(n)}`;
    expect(scanJsonText(nest(MAX_JSON_DEPTH))).toBeNull();
    expect(scanJsonText(nest(MAX_JSON_DEPTH + 1))).toMatch(/nested more than 8 levels/);
    expect(refusal(nest(100_000))).toMatch(/nested more than 8 levels/);
    // Brackets and digits inside strings, including escaped quotes, are text, not structure.
    expect(scanJsonText(JSON.stringify({ note: '[[[[[[[[[[ "\\" 90071992547409931234' }))).toBeNull();
  });

  it('refuses too many actions, long ids and long seeds with the field named', () => {
    const action = record.actionLog[0];
    if (action === undefined) throw new Error('action');
    const many = Array.from({ length: 50_001 }, (_, i) => ({ ...action, seq: i }));
    const p = parseRecord({ ...record, actionLog: many });
    expect(p.ok ? '' : p.problems.join(' ')).toMatch(/\$\.actionLog: at most 50000 actions, found 50001/);
    expect(refusal(recordWith({ runId: `classic-${'a'.repeat(60)}` }))).toMatch(/\$\.runId: expected letters, digits/);
    expect(refusal(recordWith({ seed: 'x'.repeat(257) }))).toMatch(/\$\.seed: expected a seed of 1 to 256 characters/);
    expect(refusal(recordWith({ actionLog: [{ ...action, payload: { ...action.payload, orderId: 'o'.repeat(65) } }] }))).toMatch(/payload\.orderId: expected a number, short text or null/);
  });
});

describe('unsafe numbers and impossible times (TASK-6.7.3)', () => {
  it('refuses numbers a JavaScript number would change, and values beyond the safe range', () => {
    expect(scanJsonText('{"a":9007199254740993}')).toMatch(/more digits than can be kept exactly/);
    expect(scanJsonText('{"a":0.30000000000000004}')).toMatch(/more digits/);
    expect(scanJsonText('{"a":-12345.25,"b":1e21,"c":100000000000000000000}')).toBeNull();
    expect(refusal(canonical.replace(`"endedAtMs":${record.endedAtMs}`, '"endedAtMs":120000.0000000000001'))).toMatch(/more digits/);
    expect(refusal(canonical.replace(`"endedAtMs":${record.endedAtMs}`, '"endedAtMs":1e400'))).toMatch(/\$\.endedAtMs: expected a whole number/);
    const a = record.actionLog[1];
    if (a === undefined) throw new Error('action');
    const big = record.actionLog.map((x, i) => (i === 1 ? { ...a, payload: { ...a.payload, quantity: 1e20 } } : x));
    expect(refusal(recordWith({ actionLog: big }))).toMatch(/actionLog\[1\]\.payload\.quantity/);
  });

  it('refuses timestamps and tape positions that cannot happen', () => {
    const log = record.actionLog;
    const last = log[log.length - 1];
    const first = log[0];
    const second = log[1];
    if (last === undefined || first === undefined || second === undefined) throw new Error('actions');
    expect(refusal(recordWith({ endedAtMs: last.virtualTimestamp - 1 }))).toMatch(/cannot end before its last action/);
    expect(refusal(recordWith({ endTapeCursor: 0 }))).toMatch(/before the tape position of its last action/);
    expect(refusal(recordWith({ actionLog: [last, first].map((x, i) => ({ ...x, seq: i })) }))).toMatch(/not before/);
    expect(refusal(recordWith({ endedAtMs: 24 * 60 * 60 * 1_000 + 1 }))).toMatch(/within a day/);
    // Within a day but after the scenario's session: parsed, then refused by the replay.
    const late = { ...record, endedAtMs: 3_600_000 };
    expect(parseRecord(late).ok).toBe(true);
    expect(restoreRun(late)).toMatchObject({ ok: false, reason: expect.stringMatching(/after the 120000 ms session/) as unknown });
  });
});

describe('totals are recomputed, never read (TASK-6.7.5)', () => {
  it('refuses score or P&L claims inside a file, and ignores optional fields of a newer minor version', () => {
    expect(refusal(fileWith({ score: 100 }))).toMatch(/unexpected fields score/);
    expect(refusal(fileWith({ record: { ...record, pnlMinor: 99_999_999 } }))).toMatch(/unexpected property "pnlMinor"/);
    const newer = parseRunImport(fileWith({ formatVersion: '1.4', score: 100, pnlMinor: 99_999_999 }));
    if (!newer.ok) throw new Error(newer.problems.join());
    expect(newer.runs[0]?.migrated).toBe('Read a file of format 1.4 (newer than 1.1); its extra fields score, pnlMinor were ignored.');
    const restored = restoreRun(newer.runs[0]?.record ?? record);
    if (!restored.ok) throw new Error(restored.reason);
    expect(restored.run.result.valuation.pnlMinor).toBe(played.result.valuation.pnlMinor);
    expect(restored.run.result.valuation.pnlMinor).not.toBe(99_999_999);
  });
});

describe('version migrations and digest failures (TASK-6.7.1, 6.7.6)', () => {
  it('reads 1, "1.0" and newer minors; refuses newer majors, malformed versions and unknown fields at a known minor', () => {
    const oldFile: Record<string, unknown> = { ...runFileOf(record) };
    delete oldFile.note;
    expect(parseRunImport(JSON.stringify({ ...oldFile, formatVersion: '1.0' })).ok).toBe(true);
    expect(parseRunImport(JSON.stringify({ ...oldFile, formatVersion: 1 })).ok).toBe(true);
    // A 1.1 file's note is known; a note in a 1.0 file is not.
    expect(parseRunImport(fileWith({ formatVersion: '1.1' })).ok).toBe(true);
    expect(refusal(fileWith({ formatVersion: '1.1', note: 7 }))).toMatch(/unexpected fields note/);
    expect(parseRunImport(exportRun(record)).ok).toBe(true);
    expect(refusal(fileWith({ formatVersion: '1.0', note: 'x' }))).toMatch(/unexpected fields note/);
    for (const v of ['2', '2.1', 'v1', '01.0.0', '', -1, null, true]) expect(refusal(fileWith({ formatVersion: v }))).toMatch(/formatVersion|newer version/);
    const bare = parseRunImport(canonical);
    expect(bare.ok && serializeRecord(bare.runs[0]?.record ?? record)).toBe(canonical);
  });

  it('names the first digest that differs', () => {
    const r = (patch: Partial<ReplayRecord>) => restoreRun({ ...record, ...patch });
    expect(r({ initialStateDigest: 'a'.repeat(64) })).toMatchObject({ ok: false, reason: expect.stringMatching(/^The starting market does not match/) as unknown });
    expect(r({ finalEventDigest: 'a'.repeat(64) })).toMatchObject({ ok: false, reason: expect.stringMatching(/the events differ from the recorded run/) as unknown });
    expect(r({ finalResultDigest: 'a'.repeat(64) })).toMatchObject({ ok: false, reason: expect.stringMatching(/the events match but the final result differs/) as unknown });
  });
});

/** Deterministic fuzzing: every mutation is refused, or accepted only when it changes nothing. */
describe('fuzzed imports never throw and never accept a changed run (TASK-6.7.4)', () => {
  const draw = (state: { s: PrngState }, bound: number) => {
    const d = nextIntBelow(state.s, bound);
    state.s = d.state;
    return d.value;
  };
  const stream = (name: string) => {
    const s = deriveStream('import-fuzz', name);
    if (!s.ok) throw new Error('stream');
    return { s: s.value };
  };

  it('structural mutations of the ordered action log', () => {
    const rng = stream('actions');
    let accepted = 0;
    for (let n = 0; n < 160; n += 1) {
      const log = record.actionLog.map((a) => ({ ...a, payload: { ...a.payload } })) as { seq: number; virtualTimestamp: number; kind: string; payload: Record<string, unknown> }[];
      const i = draw(rng, log.length);
      const j = draw(rng, log.length);
      const a = log[i];
      if (a === undefined) throw new Error('action');
      switch (draw(rng, 9)) {
        case 0: [log[i], log[j]] = [log[j] ?? a, a]; break;
        case 1: log.splice(i, 0, { ...a }); break;
        case 2: log.splice(i, 1); break;
        case 3: a.virtualTimestamp += draw(rng, 3) === 0 ? -1 : draw(rng, 5_000); break;
        case 4: a.payload.tapeCursor = (a.payload.tapeCursor as number) + draw(rng, 7) - 3; break;
        case 5: a.kind = ['place_limit', 'place_market', 'cancel', 'advance'][draw(rng, 4)] ?? 'cancel'; break;
        case 6: a.seq += 1 + draw(rng, 3); break;
        case 7: a.payload.quantity = [0, 2, 3, -1, 1.5, 10_000][draw(rng, 6)]; break;
        default: a.payload.priceTicks = (typeof a.payload.priceTicks === 'number' ? a.payload.priceTicks : 100) + draw(rng, 9) - 4;
      }
      const renumber = draw(rng, 2) === 0;
      const actionLog = renumber ? log.map((x, k) => ({ ...x, seq: k })) : log;
      const text = JSON.stringify({ ...record, actionLog });
      let outcome: string;
      expect(() => {
        const parsed = parseRunImport(text);
        if (!parsed.ok) outcome = 'refused';
        else {
          const restored = restoreRun(parsed.runs[0]?.record ?? record);
          outcome = restored.ok ? serializeRecord(parsed.runs[0]?.record ?? record) : 'refused';
        }
      }).not.toThrow();
      if (outcome! !== 'refused') {
        accepted += 1;
        expect(outcome!).toBe(canonical);
      }
    }
    expect(accepted).toBeLessThan(160);
  });

  it('byte-level mutations of a run file', () => {
    const rng = stream('bytes');
    const text = exportRun(record);
    const pieces = ['{', '}', '[', ']', '"', ',', ':', '0', '9', '-', 'e', '.', 'null', '\\', ' '];
    for (let n = 0; n < 400; n += 1) {
      const at = draw(rng, text.length);
      let mutated: string;
      switch (draw(rng, 4)) {
        case 0: mutated = text.slice(0, at); break;
        case 1: mutated = text.slice(0, at) + text.slice(at + 1 + draw(rng, 8)); break;
        case 2: mutated = text.slice(0, at) + (pieces[draw(rng, pieces.length)] ?? '') + text.slice(at); break;
        default: mutated = text.slice(0, at) + (pieces[draw(rng, pieces.length)] ?? '') + text.slice(at + 1);
      }
      let result: ReturnType<typeof parseRunImport> | undefined;
      expect(() => {
        result = parseRunImport(mutated);
      }).not.toThrow();
      // Anything that still parses must be the same record: the checksum guards every record byte.
      if (result?.ok === true) expect(serializeRecord(result.runs[0]?.record ?? record)).toBe(canonical);
    }
  });
});

describe('a corrupt replay cannot touch other saved data', () => {
  it('refused imports and unreadable saved runs leave learning progress and other runs unchanged', async () => {
    const backend = memoryBackend();
    const progress = createProgressStore({ backend });
    await progress.ready;
    progress.recordAttempt('Q001', true);
    const runs = createRunStore({ backend });
    await runs.ready;
    runs.save(record);
    await runs.settled();
    const before = { progress: await backend.get(PROGRESS_KEY), runs: await backend.get(RUNS_KEY) };
    expect(refusal(exportRun(record).replace('"seed": "harden00001"', '"seed": "harden00002"'))).toMatch(/checksum/);
    expect({ progress: await backend.get(PROGRESS_KEY), runs: await backend.get(RUNS_KEY) }).toEqual(before);
    await backend.set(RUNS_KEY, { schemaVersion: 1, records: 'garbage' });
    const reopened = createRunStore({ backend });
    await reopened.ready;
    expect(reopened.storage()).toBe('unreadable');
    await reopened.clear();
    expect(await backend.get(PROGRESS_KEY)).toEqual(before.progress);
    expect(createMemoryProgress()).toBeDefined();
  });
});
