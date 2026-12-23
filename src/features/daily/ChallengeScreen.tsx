import { hrefFor } from '../../app/routes';
import { Feedback, Panel } from '../../shared/ui';
import { DIFFICULTY_LABEL, sessionLength } from '../play/modes';
import { CopyField } from '../share/CopyField';
import { challengeLink, currentPageUrl, decodeChallengeCode } from './challengeCode';
import { dailyDayOfRun } from './daily';

/** A shared challenge link (TASK-7.2): the same market for anyone who opens it, and no score. */
export function ChallengeScreen({ code }: { readonly code: string }) {
  const parsed = decodeChallengeCode(code);
  if (!parsed.ok) {
    return (
      <>
        <Feedback tone="warning">
          This challenge link cannot be opened: {parsed.message} The code was <code>{code}</code>.
        </Feedback>
        <ul className="screen-links">
          <li><a href={hrefFor('daily')}>Go to the daily challenge</a></li>
          <li><a href={hrefFor('play')}>Start a new run</a></li>
        </ul>
      </>
    );
  }
  const { mode, seed, scenarioVersion, runId, sameVersion } = parsed.challenge;
  const daily = dailyDayOfRun(runId);
  return (
    <>
      <Feedback tone="info">
        A challenge link carries only a market: the scenario and its seed. It carries no score, name or progress, so any result someone tells you with it is their own unverified claim.
      </Feedback>
      <Panel title={mode.title}>
        <p>
          {DIFFICULTY_LABEL[mode.difficulty]}, {sessionLength(mode.scenario.durationVirtualSec)} of market time, seed <code>{seed}</code>
          {daily !== null && <>, the daily challenge of {daily} (UTC)</>}.
        </p>
        <p>{mode.summary}</p>
        {!sameVersion && (
          <Feedback tone="warning">
            This link was made for scenario version {scenarioVersion}; this app has version {mode.scenario.version}. You can still play, but the market differs from the one the link was made for, so results are not comparable.
          </Feedback>
        )}
        <p>
          <a className="ui-button ui-button--primary" href={hrefFor('play-run', { runId })}>Play this challenge</a>
        </p>
        <CopyField label="Challenge link" value={challengeLink(currentPageUrl(), code)} />
      </Panel>
    </>
  );
}
