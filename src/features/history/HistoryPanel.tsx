import { useState, useSyncExternalStore } from 'react';
import { hrefFor } from '../../app/routes';
import { Button, Feedback } from '../../shared/ui';
import { signedMoney } from '../account/account';
import { utcDayOf } from '../daily/daily';
import { findMode, GAME_MODES } from '../play/modes';
import { achievements, dailyStreak, isComplete, personalBests } from './achievements';
import { appHistory, type HistoryStore } from './historyStore';

/** Personal bests, achievements and the daily streak, all local and unverified (TASK-7.3). */
export function HistoryPanel({ history = appHistory(), nowMs }: { readonly history?: HistoryStore; readonly nowMs?: number }) {
  useSyncExternalStore(history.subscribe, history.version);
  const [now] = useState(() => nowMs ?? Date.now());
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState('');
  const runs = history.list();
  const bests = personalBests(runs);
  const earned = achievements(runs, GAME_MODES.length);
  const streak = dailyStreak(runs, utcDayOf(now));
  const incomplete = runs.filter((r) => !isComplete(r)).length;
  const clear = async () => {
    await history.clear();
    setConfirming(false);
    setNotice('Your run history, personal bests, achievements and streak were deleted from this browser.');
  };
  return (
    <section aria-labelledby="history-heading">
      <h2 id="history-heading">Personal bests and achievements</h2>
      <Feedback tone="info">
        Local only: these come from runs finished in this browser and are not verified by any server. They are for your own practice, not a ranking.
      </Feedback>
      <p>
        {runs.length === 0
          ? 'No finished runs yet. Play a scenario to the end of its session to set a personal best.'
          : `${runs.length} finished ${runs.length === 1 ? 'run' : 'runs'} in this browser${incomplete > 0 ? `; ${incomplete} ended early and do not count toward bests, achievements or streaks` : ''}.`}
      </p>
      {bests.length > 0 && (
        <div className="table-scroll table-scroll--full" tabIndex={0} role="region" aria-label="Personal bests table">
          <table>
            <caption>Best result per scenario version and engine version (full sessions only)</caption>
            <thead>
              <tr><th scope="col">Scenario</th><th scope="col">Version</th><th scope="col">Best result</th><th scope="col">Full sessions</th><th scope="col">Run</th></tr>
            </thead>
            <tbody>
              {bests.map((b) => (
                <tr key={b.key}>
                  <th scope="row">{findMode(b.modeId)?.title ?? b.scenarioId}</th>
                  <td>scenario {b.scenarioVersion}, engine {b.engineVersion}</td>
                  <td>{signedMoney(b.best.pnlMinor)}</td>
                  <td>{b.completeRuns}</td>
                  <td><a href={hrefFor('result', { runId: b.best.runId })}>Debrief</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h3>Daily streak</h3>
      <p>
        {streak.current > 0
          ? `${streak.current} ${streak.current === 1 ? 'day' : 'days'} in a row (longest ${streak.longest}).`
          : streak.longest > 0
            ? `No current streak; your longest was ${streak.longest} ${streak.longest === 1 ? 'day' : 'days'}.`
            : 'No daily challenge finished yet.'}{' '}
        A day counts when you finish that UTC day's challenge to the end. Missing a day only resets the count; nothing else is lost.
      </p>
      <h3>Achievements</h3>
      <ul className="achievements">
        {earned.map((a) => (
          <li key={a.id}>
            <strong>{a.title}</strong> ({a.earnedBy === null ? 'not yet' : `earned ${a.earnedBy.finishedDay}`}): {a.condition}
            {a.earnedBy !== null && (
              <>
                {' '}
                <a href={hrefFor('result', { runId: a.earnedBy.runId })} aria-label={`Debrief of the run that earned ${a.title}`}>Debrief</a>
              </>
            )}
          </li>
        ))}
      </ul>
      <p className="lab-inputs">
        {!confirming && (
          <Button variant="secondary" disabled={runs.length === 0 && history.storage() !== 'unreadable'} onClick={() => setConfirming(true)}>
            Delete run history
          </Button>
        )}
      </p>
      {confirming && (
        <div role="alertdialog" aria-labelledby="clear-history-q" className="reset-confirm">
          <p id="clear-history-q">Delete your run history, personal bests, achievements and daily streak from this browser? Saved replays are kept. This cannot be undone.</p>
          <p className="lab-inputs">
            <Button onClick={() => void clear()}>Yes, delete my run history</Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>Cancel</Button>
          </p>
        </div>
      )}
      <div role="status">{notice}</div>
    </section>
  );
}
