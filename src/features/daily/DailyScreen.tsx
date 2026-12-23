import { useState, useSyncExternalStore } from 'react';
import { hrefFor } from '../../app/routes';
import { Feedback, Panel } from '../../shared/ui';
import { signedMoney } from '../account/account';
import { appHistory, type HistoryStore, type RunSummary } from '../history/historyStore';
import { DIFFICULTY_LABEL, sessionLength } from '../play/modes';
import { CopyField } from '../share/CopyField';
import { challengeCode, challengeLink, currentPageUrl } from './challengeCode';
import { addDays, dailyChallenge, dailyStatus, FIRST_DAILY_DAY, utcDayOf, type DailyChallenge } from './daily';

const hoursLeft = (ms: number) => {
  const minutes = Math.max(0, Math.ceil(ms / 60_000));
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes} min`;
};

function ChallengeCard({ challenge, label, history }: { readonly challenge: DailyChallenge; readonly label: string; readonly history: readonly RunSummary[] }) {
  const { mode } = challenge;
  const mine = history.filter((h) => h.dailyDay === challenge.day);
  const best = mine.reduce<RunSummary | null>((b, h) => (b === null || h.pnlMinor > b.pnlMinor ? h : b), null);
  return (
    <>
      <p>
        <strong>{mode.title}</strong> ({DIFFICULTY_LABEL[mode.difficulty]}, {sessionLength(mode.scenario.durationVirtualSec)} of market time), seed <code>{challenge.seed}</code>.
      </p>
      <p>{mode.summary}</p>
      {mode.scenario.version !== challenge.scenarioVersion && (
        <Feedback tone="warning">This challenge was set for scenario version {challenge.scenarioVersion}; this app has version {mode.scenario.version}, so its market differs from other players' and results are not comparable.</Feedback>
      )}
      <p>
        <a className="ui-button ui-button--primary" href={hrefFor('play-run', { runId: challenge.runId })}>{label}</a>
      </p>
      <CopyField label={`Challenge link for ${challenge.day}`} value={challengeLink(currentPageUrl(), challengeCode(mode.id, challenge.scenarioVersion, challenge.seed))} />
      <p>
        {best === null
          ? 'You have not finished this challenge in this browser.'
          : `Your best here: ${signedMoney(best.pnlMinor)} with ${best.fillCount} ${best.fillCount === 1 ? 'fill' : 'fills'}, from ${mine.length} ${mine.length === 1 ? 'attempt' : 'attempts'}.`}{' '}
        {best !== null && <a href={hrefFor('result', { runId: challenge.runId })}>Open the latest debrief</a>}
      </p>
    </>
  );
}

/** Daily challenge (TASK-7.1): today's UTC-day market, past days, and your local daily history. */
export function DailyScreen({ nowMs, history = appHistory() }: { readonly nowMs?: number; readonly history?: HistoryStore }) {
  useSyncExternalStore(history.subscribe, history.version);
  // The device clock is read once, here at the app boundary; the challenge itself is a pure function of the day.
  const [now] = useState(() => nowMs ?? Date.now());
  const today = utcDayOf(now);
  const yesterday = addDays(today, -1) ?? today;
  const [pastDay, setPastDay] = useState(yesterday);
  const current = dailyChallenge(today);
  const past = dailyChallenge(pastDay);
  const runs = history.list();
  const days = [...new Set(runs.flatMap((r) => (r.dailyDay === null ? [] : [r.dailyDay])))].sort().reverse();
  return (
    <>
      <p>
        Everyone gets the same market on the same UTC day, with no account and no server. Results stay in this browser: they are self-reported and unverified, and there is no leaderboard.
      </p>
      <Panel title={`Today: ${today} (UTC)`}>
        {current.ok ? (
          <>
            <p className="muted">
              Open from 00:00 to 24:00 UTC; {hoursLeft(current.challenge.closesAtMs - now)} left by this device's clock. The day comes from your device clock, so a wrong clock shows a different day.
            </p>
            <ChallengeCard challenge={current.challenge} label="Play today's challenge" history={runs} />
          </>
        ) : (
          <Feedback tone="warning">No daily challenge for this day: {current.message} Check your device's date.</Feedback>
        )}
      </Panel>
      <Panel title="Past challenges">
        <p>
          <label htmlFor="past-day">Day (UTC)</label>{' '}
          <input id="past-day" type="date" min={FIRST_DAILY_DAY} max={yesterday} value={pastDay} onChange={(e) => setPastDay(e.target.value)} />
        </p>
        {past.ok && dailyStatus(past.challenge, now) === 'past' ? (
          <ChallengeCard challenge={past.challenge} label={`Play the ${past.challenge.day} challenge`} history={runs} />
        ) : (
          <Feedback tone="info">{past.ok ? 'Choose a day before today: today has its own challenge above, and future days are not open yet.' : past.message}</Feedback>
        )}
      </Panel>
      <Panel title="Your daily challenges">
        {days.length === 0 ? (
          <p>No daily challenge finished in this browser yet.</p>
        ) : (
          <div className="table-scroll table-scroll--full" tabIndex={0} role="region" aria-label="Your daily challenges table">
            <table>
              <caption>Daily challenges you finished, newest first (kept in this browser after the day ends)</caption>
              <thead>
                <tr><th scope="col">Day (UTC)</th><th scope="col">Scenario</th><th scope="col">Best result</th><th scope="col">Attempts</th><th scope="col">Open</th></tr>
              </thead>
              <tbody>
                {days.map((day) => {
                  const mine = runs.filter((r) => r.dailyDay === day);
                  const best = Math.max(...mine.map((r) => r.pnlMinor));
                  const c = dailyChallenge(day);
                  return (
                    <tr key={day}>
                      <th scope="row">{day}</th>
                      <td>{c.ok ? c.challenge.mode.title : mine[0]?.scenarioId}</td>
                      <td>{signedMoney(best)}</td>
                      <td>{mine.length}</td>
                      <td>
                        {c.ok && (
                          <>
                            <a href={hrefFor('result', { runId: c.challenge.runId })}>Debrief</a>{' '}
                            <a href={hrefFor('replay', { runId: c.challenge.runId })}>Replay</a>{' '}
                            <a href={hrefFor('play-run', { runId: c.challenge.runId })}>Play again</a>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}
