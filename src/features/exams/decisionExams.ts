/**
 * Timed decision exams (TASK-5.4): a fixed scenario and seed, played once on
 * the timed clock, scored against risk limits and a reference strategy on the
 * same market. The score is always computed by replaying the recorded actions,
 * so the same decisions give the same score on any machine, at any time.
 */
import type { RunSnapshot } from '../../app/adapter';
import { createGameAdapter } from '../../app/gameAdapter';
import { playPolicy, type QuotePolicy } from '../../app/referencePolicies';
import { createEngine, isRejection } from '../../core/sim';
import type { ActionRecord, PlayerAction, RunResult } from '../../core/types';
import { debriefOf, type Debrief } from '../result/debrief';
import { findMode, type GameMode } from '../play/modes';

export interface DecisionExam {
  readonly id: string;
  readonly title: string;
  readonly modeId: string;
  /** Fixed, so every candidate faces the same market. */
  readonly seed: string;
  readonly goal: string;
  /** Skills this exam gives evidence for (TASK-5.5). */
  readonly skillTags: readonly string[];
}

export const DECISION_EXAMS: readonly DecisionExam[] = [
  {
    id: 'decision-inventory',
    title: 'Timed exam: Inventory control',
    modeId: 'inventory',
    seed: 'examinventory01',
    goal: 'Make a two-sided market for the whole session while keeping your position small.',
    skillTags: ['inventory', 'risk', 'quotes'],
  },
  {
    id: 'decision-news',
    title: 'Timed exam: Trading through news',
    modeId: 'news',
    seed: 'examnews000001',
    goal: 'Keep quoting, react to the headline without taking a large position, and protect your equity.',
    skillTags: ['news', 'risk', 'quotes'],
  },
];

/** The strategy baseline: quote 4 ticks either side every 10 s, size 1, stop adding past 4 units, step back 10 s after news. */
export const REFERENCE_POLICY: QuotePolicy = { name: 'reference', halfSpreadTicks: 4, size: 1, requoteEverySec: 10, inventoryBand: 4, newsPauseSec: 10 };

/** What an exam attempt records: enough to replay it exactly (TASK-5.4.2). */
export interface ExamRecord {
  readonly examId: string;
  readonly scenarioId: string;
  readonly scenarioVersion: number;
  readonly engineVersion: string;
  readonly seed: string;
  readonly timeBudgetMs: number;
  readonly endedAtMs: number;
  readonly actionLog: readonly ActionRecord[];
  readonly finalResultDigest: string;
}

export function examRecordOf(exam: DecisionExam, mode: GameMode, result: RunResult): ExamRecord {
  return Object.freeze({
    examId: exam.id,
    scenarioId: result.scenarioId,
    scenarioVersion: result.scenarioVersion,
    engineVersion: result.engineVersion,
    seed: result.seed,
    timeBudgetMs: mode.scenario.durationVirtualSec * 1_000,
    endedAtMs: result.endedAtMs,
    actionLog: result.actionLog,
    finalResultDigest: result.finalResultDigest,
  });
}

export function examMode(exam: DecisionExam): GameMode {
  const mode = findMode(exam.modeId);
  if (mode === undefined) throw new Error(`Exam ${exam.id} needs mode ${exam.modeId}.`);
  return mode;
}

function actionOf(record: ActionRecord): PlayerAction {
  const p = record.payload;
  if (record.kind === 'cancel') return { kind: 'cancel', orderId: p.orderId } as unknown as PlayerAction;
  if (record.kind === 'place_market') return { kind: 'place_market', orderId: p.orderId, side: p.side, quantity: p.quantity } as unknown as PlayerAction;
  return { kind: 'place_limit', orderId: p.orderId, side: p.side, priceTicks: p.priceTicks, quantity: p.quantity } as unknown as PlayerAction;
}

export type ReplayOutcome = { readonly ok: true; readonly result: RunResult; readonly snapshot: RunSnapshot } | { readonly ok: false; readonly reason: string };

/**
 * Replay a recorded attempt through the same adapter the desk uses, with each
 * action at its recorded virtual time, and check the final digest.
 */
export function replayExam(record: ExamRecord, mode: GameMode): ReplayOutcome {
  const { scenario } = mode;
  if (record.scenarioId !== scenario.id || record.scenarioVersion !== scenario.version) return { ok: false, reason: 'The attempt was made on another scenario version.' };
  if (mode.latencyMs > 0) return { ok: false, reason: 'Exams do not use delayed commands.' };
  const api = createEngine(mode.engineOptions);
  if (record.engineVersion !== api.engineVersion) return { ok: false, reason: 'The attempt was made with another engine version.' };
  const created = api.createRun(scenario, record.seed);
  if (isRejection(created)) return { ok: false, reason: created.message };
  const started = api.start(created);
  if (started.rejection !== null) return { ok: false, reason: started.rejection.message };
  const adapter = createGameAdapter(api, started.state);
  for (const r of record.actionLog) {
    if (adapter.advanceTo(r.virtualTimestamp) !== null) return { ok: false, reason: 'The action log does not fit this market.' };
    adapter.dispatch(actionOf(r));
  }
  if (adapter.advanceTo(record.endedAtMs) !== null) return { ok: false, reason: 'The end time does not fit this market.' };
  if (adapter.getView().status === 'running' && adapter.end() !== null) return { ok: false, reason: 'The attempt could not be ended.' };
  const result = adapter.finish();
  if (result.finalResultDigest !== record.finalResultDigest) return { ok: false, reason: 'Replaying the actions gives a different result, so the record is not trusted.' };
  return { ok: true, result, snapshot: adapter.getSnapshot() };
}

export interface ScorePart {
  readonly name: string;
  readonly points: number;
  readonly max: number;
  readonly why: string;
}

export interface ExamScore {
  readonly total: number;
  readonly parts: readonly ScorePart[];
  readonly player: Debrief;
  readonly reference: Debrief;
}

/** The reference strategy's debrief on the same scenario and seed. */
export function referenceDebrief(mode: GameMode, seed: string): Debrief {
  const { snapshot, result } = playPolicy(mode, seed, REFERENCE_POLICY);
  return debriefOf(snapshot, result, mode);
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

/**
 * Score out of 100 (TASK-5.4.3), never from profit alone:
 * - Result against the reference (40): 20 for matching it, plus or minus 20
 *   per "scale" of difference. Scale = the larger of the reference's absolute
 *   profit, its drawdown, and 100 ticks of one unit, so a lucky gamble cannot
 *   run away with the score.
 * - Risk (30): how far the largest position stayed below the scenario limit.
 * - Drawdown (20): full points at or below the reference's drawdown, less as
 *   it grows by one scale.
 * - Participation (10): fills compared with the reference's.
 * Risk and drawdown points are multiplied by participation, so doing nothing
 * cannot earn them.
 */
export function scoreDecision(player: Debrief, reference: Debrief, mode: GameMode): ExamScore {
  const { scenario } = mode;
  const tick = scenario.asset.tickValueMinor;
  const pnl = player.result.valuation.pnlMinor as number;
  const refPnl = reference.result.valuation.pnlMinor as number;
  const scale = Math.max(Math.abs(refPnl), reference.drawdownMinor, 100 * tick);
  const participation = clamp(player.result.fillCount / Math.max(1, reference.result.fillCount), 0, 1);
  const limit = scenario.portfolio.maxAbsInventory;
  const resultPts = clamp(20 + (20 * (pnl - refPnl)) / scale, 0, 40);
  const riskPts = 30 * clamp(1 - player.largestPosition / limit, 0, 1) * participation;
  const ddPts = 20 * clamp(1 - Math.max(0, player.drawdownMinor - reference.drawdownMinor) / scale, 0, 1) * participation;
  const partPts = 10 * participation;
  const parts: ScorePart[] = [
    { name: 'Result against the reference', points: round1(resultPts), max: 40, why: pnl === refPnl ? 'Same profit or loss as the reference strategy.' : `${pnl > refPnl ? 'Better' : 'Worse'} than the reference strategy by ${Math.abs(pnl - refPnl)} minor units.` },
    { name: 'Risk', points: round1(riskPts), max: 30, why: `Largest position ${player.largestPosition} of a limit of ${limit} units.` },
    { name: 'Drawdown', points: round1(ddPts), max: 20, why: `Largest fall in equity ${player.drawdownMinor} minor units; the reference's was ${reference.drawdownMinor}.` },
    { name: 'Participation', points: round1(partPts), max: 10, why: `${player.result.fillCount} fills; the reference had ${reference.result.fillCount}.` },
  ];
  const total = round1(parts.reduce((t, p) => t + p.points, 0));
  return { total, parts, player, reference };
}

/** Replay a record and score it: the single path from decisions to score. */
export function scoreRecord(record: ExamRecord): { readonly ok: true; readonly score: ExamScore } | { readonly ok: false; readonly reason: string } {
  const exam = DECISION_EXAMS.find((e) => e.id === record.examId);
  if (exam === undefined) return { ok: false, reason: 'Unknown exam.' };
  if (record.seed !== exam.seed) return { ok: false, reason: 'The attempt used another market seed.' };
  const mode = examMode(exam);
  const replay = replayExam(record, mode);
  if (!replay.ok) return replay;
  return { ok: true, score: scoreDecision(debriefOf(replay.snapshot, replay.result, mode), referenceDebrief(mode, exam.seed), mode) };
}
