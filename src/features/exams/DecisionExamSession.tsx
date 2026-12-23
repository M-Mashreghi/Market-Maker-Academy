import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { GameAdapter } from '../../app/adapter';
import { createGameAdapter } from '../../app/gameAdapter';
import { hrefFor } from '../../app/routes';
import { browserTimer, createSessionClock, TIMED_CLOCK, type SessionClock, type Timer } from '../../app/sessionClock';
import type { ProgressStore } from '../../content/progress';
import { Button, Feedback, Panel } from '../../shared/ui';
import { clockText } from '../market/series';
import { DeskPanels } from '../play/RunScreen';
import { RoundControls } from '../play/RoundControls';
import { runIdFor, startRunFromId } from '../play/runSetup';
import { rememberFinishedRun } from '../result/finishedRuns';
import { examMode, examRecordOf, REFERENCE_POLICY, scoreRecord, type DecisionExam, type ExamRecord, type ExamScore } from './decisionExams';
import { timerAnnouncement } from './timerAnnouncement';

type Phase = 'intro' | 'live' | 'done';

/**
 * A timed decision exam (TASK-5.4): rules first, then the real desk on the
 * timed clock (no pause, no single rounds, no review stops, no coach), then
 * the score and debrief, which exist only after the exam has ended.
 */
export function DecisionExamSession({ exam, store, timer = browserTimer }: { readonly exam: DecisionExam; readonly store: ProgressStore; readonly timer?: Timer }) {
  const mode = examMode(exam);
  const [phase, setPhase] = useState<Phase>('intro');
  const [attempt, setAttempt] = useState(0);
  const [outcome, setOutcome] = useState<{ readonly record: ExamRecord; readonly score: ExamScore } | { readonly error: string } | null>(null);
  const budget = mode.scenario.durationVirtualSec * 1_000;
  const past = store.quizOf(exam.id);

  if (phase === 'intro') {
    return (
      <section aria-labelledby="exam-intro">
        <h2 id="exam-intro">Rules</h2>
        <p>{exam.goal}</p>
        <ul>
          <li>
            Market: scenario {mode.scenario.id} ({mode.title}), with the fixed seed <code>{exam.seed}</code>, so everyone gets the same market.
          </li>
          <li>Time budget: {clockText(budget)} of market time. Unlike practice, once you start the clock it cannot be paused, there are no single rounds and no review stops, and the coach is off.</li>
          <li>You can end early; you will be asked to confirm, and the time you used is recorded.</li>
          <li>
            The score (out of 100) compares you with a reference strategy on the same market (quotes {REFERENCE_POLICY.halfSpreadTicks} ticks either side, size {REFERENCE_POLICY.size}) and with the scenario&apos;s
            position limit: result 40, risk 30, drawdown 20, participation 10. Profit alone cannot win it.
          </li>
          <li>The score and the debrief appear only after the exam ends. It is saved in this browser only and is not a certificate.</li>
        </ul>
        <p>{past === null ? 'No attempts yet.' : `Attempts: ${past.attempts}. Best score: ${past.bestPercent}. Last score: ${past.lastPercent}.`}</p>
        <Button onClick={() => setPhase('live')}>Open the exam desk</Button>
      </section>
    );
  }

  if (phase === 'done' && outcome !== null) {
    return (
      <ExamResult
        exam={exam}
        outcome={outcome}
        onRetake={() => {
          setOutcome(null);
          setAttempt((a) => a + 1);
          setPhase('live');
        }}
      />
    );
  }

  return (
    <LiveExam
      key={attempt}
      exam={exam}
      timer={timer}
      onFinished={(adapter) => {
        const result = adapter.finish();
        const runId = runIdFor(mode.id, exam.seed);
        rememberFinishedRun({ runId, result, snapshot: adapter.getSnapshot(), reveal: adapter.reveal() });
        const record = examRecordOf(exam, mode, result);
        const scored = scoreRecord(record);
        if (scored.ok) store.recordQuiz(exam.id, scored.score.total);
        setOutcome(scored.ok ? { record, score: scored.score } : { error: scored.reason });
        setPhase('done');
      }}
    />
  );
}

function LiveExam({ exam, timer, onFinished }: { readonly exam: DecisionExam; readonly timer: Timer; readonly onFinished: (adapter: GameAdapter) => void }) {
  const mode = examMode(exam);
  const durationMs = mode.scenario.durationVirtualSec * 1_000;
  const [{ adapter, clock }] = useState(() => {
    const run = startRunFromId(runIdFor(mode.id, exam.seed));
    if ('error' in run) throw new Error(run.error);
    const created = createGameAdapter(run.api, run.state);
    return { adapter: created, clock: createSessionClock(created, durationMs, TIMED_CLOCK, timer) as SessionClock };
  });
  const { view } = useSyncExternalStore(adapter.subscribe, adapter.getSnapshot);
  const clockState = useSyncExternalStore(clock.subscribe, clock.getState);
  useEffect(() => () => clock.dispose(), [clock]);
  const finished = clockState.phase === 'finished';
  const done = useRef(false);
  useEffect(() => {
    if (finished && !done.current) {
      done.current = true;
      onFinished(adapter);
    }
  }, [finished, adapter, onFinished]);

  // Announce virtual time left at whole minutes, 30 s, 10 s and the end only.
  const remaining = Math.max(0, Math.ceil((durationMs - view.now) / 1_000));
  const previous = useRef(remaining);
  const [announcement, setAnnouncement] = useState('');
  useEffect(() => {
    const said = timerAnnouncement(previous.current, remaining);
    previous.current = remaining;
    if (said !== null) setAnnouncement(said);
  }, [remaining]);

  return (
    <>
      <Panel title="Exam time">
        <p className="clock">
          Time left: <strong>{clockText(Math.max(0, durationMs - view.now))}</strong> of market time
        </p>
        <p role="status" aria-live="polite" className="visually-hidden">
          {announcement}
        </p>
      </Panel>
      <RoundControls clock={clock} state={clockState} now={view.now} durationMs={durationMs} />
      <DeskPanels adapter={adapter} mode={mode} request={null} />
    </>
  );
}

function ExamResult({ exam, outcome, onRetake }: { readonly exam: DecisionExam; readonly outcome: { readonly record: ExamRecord; readonly score: ExamScore } | { readonly error: string }; readonly onRetake: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const mode = useMemo(() => examMode(exam), [exam]);
  if ('error' in outcome) {
    return (
      <section aria-labelledby="exam-result">
        <h2 id="exam-result" ref={heading} tabIndex={-1}>
          The exam could not be scored
        </h2>
        <Feedback tone="error">{outcome.error}</Feedback>
        <Button onClick={onRetake}>Take the exam again</Button>
      </section>
    );
  }
  const { record, score } = outcome;
  const pnl = score.player.result.valuation.pnlMinor as number;
  return (
    <section aria-labelledby="exam-result">
      <h2 id="exam-result" ref={heading} tabIndex={-1}>
        Your score: {score.total} of 100
      </h2>
      <p>
        Computed by replaying your {record.actionLog.length} recorded {record.actionLog.length === 1 ? 'action' : 'actions'} on the same market, so the same decisions always give this score. Profit or loss: {pnl} minor units.
      </p>
      <table className="skills-table">
        <caption>How the score is made</caption>
        <thead>
          <tr>
            <th scope="col">Part</th>
            <th scope="col">Points</th>
            <th scope="col">Why</th>
          </tr>
        </thead>
        <tbody>
          {score.parts.map((p) => (
            <tr key={p.name}>
              <th scope="row">{p.name}</th>
              <td>
                {p.points} of {p.max}
              </td>
              <td>{p.why}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>Lesson from this attempt: {score.player.lesson}</p>
      <dl className="mode-facts">
        <div>
          <dt>Scenario</dt>
          <dd>
            {record.scenarioId}, version {record.scenarioVersion} ({mode.title})
          </dd>
        </div>
        <div>
          <dt>Engine version</dt>
          <dd>{record.engineVersion}</dd>
        </div>
        <div>
          <dt>Seed</dt>
          <dd>
            <code>{record.seed}</code>
          </dd>
        </div>
        <div>
          <dt>Time used</dt>
          <dd>
            {clockText(record.endedAtMs)} of {clockText(record.timeBudgetMs)}
          </dd>
        </div>
        <div>
          <dt>Result digest</dt>
          <dd>
            <code>{record.finalResultDigest.slice(0, 16)}</code>
          </dd>
        </div>
      </dl>
      <p className="muted">A score kept in this browser only. It is not verified and not a certificate.</p>
      <p className="quote-controls">
        <a className="ui-button ui-button--primary link-button" href={hrefFor('result', { runId: runIdFor(mode.id, record.seed) })}>
          See the full debrief
        </a>
        <Button variant="secondary" onClick={onRetake}>
          Take the exam again
        </Button>
        <a href={hrefFor('exams')}>All exams</a>
      </p>
    </section>
  );
}
