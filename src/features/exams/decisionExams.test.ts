import { describe, expect, it } from 'vitest';
import { IDLE, playPolicy, type QuotePolicy } from '../../app/referencePolicies';
import { createEngine, isRejection, replayRun } from '../../core/sim';
import { SEED_PATTERN } from '../play/runSetup';
import { DECISION_EXAMS, examMode, examRecordOf, REFERENCE_POLICY, replayExam, scoreRecord, type ExamRecord } from './decisionExams';

const TIGHT: QuotePolicy = { name: 'tight and large', halfSpreadTicks: 1, size: 3, requoteEverySec: 5 };
const BANDED: QuotePolicy = { name: 'banded and skewed', halfSpreadTicks: 3, size: 2, requoteEverySec: 5, inventoryBand: 3, skewTicksPerUnit: 1, newsPauseSec: 5 };

const attempt = (examId: string, policy: QuotePolicy): ExamRecord => {
  const exam = DECISION_EXAMS.find((e) => e.id === examId);
  if (exam === undefined) throw new Error(examId);
  const mode = examMode(exam);
  return examRecordOf(exam, mode, playPolicy(mode, exam.seed, policy).result);
};
const total = (record: ExamRecord) => {
  const s = scoreRecord(record);
  if (!s.ok) throw new Error(s.reason);
  return s.score;
};

describe('timed decision exams (TASK-5.4)', () => {
  it('use real scenarios with fixed valid seeds and no command delay', () => {
    expect(DECISION_EXAMS.map((e) => e.id)).toEqual(['decision-inventory', 'decision-news']);
    for (const e of DECISION_EXAMS) {
      expect(e.seed).toMatch(SEED_PATTERN);
      expect(examMode(e).latencyMs).toBe(0);
    }
  });

  it('record the seed, time budget and full action log; the engine replays it to the same digest', () => {
    const record = attempt('decision-inventory', BANDED);
    expect(record).toMatchObject({ examId: 'decision-inventory', scenarioId: 'S03', seed: 'examinventory01', timeBudgetMs: 120_000, endedAtMs: 120_000 });
    expect(record.actionLog.length).toBeGreaterThan(20);
    const mode = examMode(DECISION_EXAMS[0] as (typeof DECISION_EXAMS)[number]);
    const replayed = replayRun({ scenario: mode.scenario, seed: record.seed, engineVersion: record.engineVersion, actionLog: record.actionLog, endedAtMs: record.endedAtMs, endTapeCursor: playPolicy(mode, record.seed, BANDED).result.endTapeCursor }, mode.engineOptions);
    if (isRejection(replayed)) throw new Error(replayed.code);
    expect(replayed.finalResultDigest).toBe(record.finalResultDigest);
  });

  it('the same decisions replay into the same score, also after a JSON round trip', () => {
    for (const exam of DECISION_EXAMS) {
      const record = attempt(exam.id, BANDED);
      const a = total(record);
      const b = total(JSON.parse(JSON.stringify(record)) as ExamRecord);
      expect(b.total).toBe(a.total);
      expect(b.parts).toEqual(a.parts);
    }
  });

  it('a record that was changed, or made on another seed or engine, is not scored', () => {
    const record = attempt('decision-inventory', BANDED);
    const first = record.actionLog.find((a) => a.kind === 'place_limit');
    if (first === undefined) throw new Error('no order');
    const tampered = { ...record, actionLog: record.actionLog.map((a) => (a === first ? { ...a, payload: { ...a.payload, priceTicks: (a.payload.priceTicks as number) - 1 } } : a)) };
    expect(scoreRecord(tampered)).toEqual({ ok: false, reason: 'Replaying the actions gives a different result, so the record is not trusted.' });
    expect(scoreRecord({ ...record, seed: 'othermarket01' })).toEqual({ ok: false, reason: 'The attempt used another market seed.' });
    expect(scoreRecord({ ...record, engineVersion: '0.0.1' })).toEqual({ ok: false, reason: 'The attempt was made with another engine version.' });
    expect(scoreRecord({ ...record, examId: 'decision-none' })).toEqual({ ok: false, reason: 'Unknown exam.' });
    const mode = examMode(DECISION_EXAMS[0] as (typeof DECISION_EXAMS)[number]);
    expect(replayExam({ ...record, scenarioVersion: 99 }, mode)).toEqual({ ok: false, reason: 'The attempt was made on another scenario version.' });
  });

  it('scores against risk and the reference, not profit alone (pinned on the fixed seeds)', () => {
    const scores = (examId: string) => Object.fromEntries([REFERENCE_POLICY, IDLE, TIGHT, BANDED].map((p) => [p.name, total(attempt(examId, p)).total]));
    expect(scores('decision-inventory')).toEqual({ reference: 75, 'no action': 31.2, 'tight and large': 12.5, 'banded and skewed': 94.6 });
    expect(scores('decision-news')).toEqual({ reference: 75.5, 'no action': 29.9, 'tight and large': 58.7, 'banded and skewed': 82.9 });

    const reference = total(attempt('decision-inventory', REFERENCE_POLICY));
    expect(reference.parts.map((p) => [p.name, p.points, p.max])).toEqual([
      ['Result against the reference', 20, 40],
      ['Risk', 25, 30],
      ['Drawdown', 20, 20],
      ['Participation', 10, 10],
    ]);
    // Doing nothing avoids losses but earns no risk, drawdown or participation points.
    const idle = total(attempt('decision-inventory', IDLE));
    expect(idle.parts.slice(1).map((p) => p.points)).toEqual([0, 0, 0]);
    expect(idle.total).toBeLessThan(reference.total);
    // A large position costs risk points even when it trades a lot.
    const tight = total(attempt('decision-inventory', TIGHT));
    expect(tight.player.largestPosition).toBeGreaterThan(reference.player.largestPosition);
    expect(tight.parts[1]?.points).toBeLessThan(reference.parts[1]?.points ?? 0);
    for (const s of [reference, idle, tight]) {
      expect(s.total).toBeGreaterThanOrEqual(0);
      expect(s.total).toBeLessThanOrEqual(100);
    }
  });

  it('an exam ended early records the time used and still replays', () => {
    const exam = DECISION_EXAMS[0] as (typeof DECISION_EXAMS)[number];
    const mode = examMode(exam);
    const api = createEngine(mode.engineOptions);
    const created = api.createRun(mode.scenario, exam.seed);
    if (isRejection(created)) throw new Error(created.code);
    let state = api.start(created).state;
    state = api.advanceUntil(state, 30_000).state;
    state = api.end(state).state;
    const record = examRecordOf(exam, mode, api.finish(state));
    expect(record.endedAtMs).toBe(30_000);
    expect(scoreRecord(record).ok).toBe(true);
  });
});
