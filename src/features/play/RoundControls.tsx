import { useState } from 'react';
import { ROUND_MS, type ClockState, type RoundReport, type SessionClock } from '../../app/sessionClock';
import { Button, Feedback, Panel, singleClick } from '../../shared/ui';
import { playerBought } from '../market/PriceChart';
import { clockText } from '../market/series';

export interface RoundControlsProps {
  readonly clock: SessionClock;
  readonly state: ClockState;
  /** Current virtual time and session length in milliseconds. */
  readonly now: number;
  readonly durationMs: number;
}

/** Clock buttons, time and rounds left, and what happened in the last round (TASK-2.5). */
export function RoundControls({ clock, state, now, durationMs }: RoundControlsProps) {
  const [confirming, setConfirming] = useState(false);
  const { phase } = state;
  const { policy, rounds } = clock;
  const round = Math.min(rounds, Math.floor(now / ROUND_MS) + 1);
  const left = rounds - round;

  // One button element for start, pause and resume, so keyboard focus survives each change.
  const main = phase === 'auto' ? { label: 'Pause', run: clock.pause } : phase === 'paused' ? { label: 'Resume', run: clock.resume } : { label: now === 0 ? 'Start the clock' : 'Run the clock', run: clock.start };

  return (
    <Panel title="Session clock">
      <p className="clock">
        <strong>{clockText(now)}</strong> of {clockText(durationMs)}
        {phase === 'finished' ? ' · Session over' : ` · Round ${round} of ${rounds} · ${left === 0 ? 'last round' : `${left} ${left === 1 ? 'round' : 'rounds'} left after this one`}`}
        {phase === 'paused' && ' · Paused'}
      </p>
      {phase !== 'finished' && (
        <div className="quote-controls">
          {(phase !== 'auto' || policy.pauseAllowed) && <Button onClick={singleClick(main.run)}>{main.label}</Button>}
          {policy.stepAllowed && (
            <Button variant="secondary" disabled={phase === 'auto'} onClick={singleClick(clock.playRound)}>
              Play one round
            </Button>
          )}
          {confirming ? (
            <span role="group" aria-label="End the session now?" className="quote-controls">
              <Button variant="secondary" autoFocus onClick={() => setConfirming(false)}>
                Keep playing
              </Button>
              <Button variant="secondary" onClick={singleClick(clock.end)}>
                Yes, end it now
              </Button>
            </span>
          ) : (
            <Button variant="secondary" onClick={singleClick(() => setConfirming(true))}>
              End session
            </Button>
          )}
        </div>
      )}
      {state.checkpoint !== null && phase === 'held' && (
        <Feedback tone="info">
          <strong>Review at {clockText(state.checkpoint.atMs)}: {state.checkpoint.title}.</strong> {state.checkpoint.text} The clock is holding here; look at the book and your orders, then go on when you are ready.
        </Feedback>
      )}
      <p className="muted">{policy.stepAllowed ? HELP[phase] : TIMED_HELP[phase]}</p>
      {state.report !== null && <LastRound report={state.report} quiet={phase === 'auto'} />}
    </Panel>
  );
}

const HELP = {
  held: 'Time is standing still and you can place or cancel orders. Play one round (10 seconds of market time), or let the clock run.',
  auto: 'The market is moving. Place and cancel orders at any time.',
  paused: 'Time is standing still. You can edit your quote, but orders are accepted only after you resume.',
  finished: 'No more orders are accepted.',
} as const;

/** The timed clock (exams): no single rounds and no pause once started. */
const TIMED_HELP = {
  held: 'Time is standing still until you start the clock. Once started, the clock cannot be paused.',
  auto: 'The market is moving and the clock cannot be paused. Place and cancel orders at any time.',
  paused: 'Time is standing still.',
  finished: 'No more orders are accepted.',
} as const;

/** The last round in words. A quiet round is shown but not announced while the clock runs. */
function LastRound({ report, quiet }: { readonly report: RoundReport; readonly quiet: boolean }) {
  const text = roundText(report);
  if (quiet && report.fills.length === 0) return <p>{text}</p>;
  return <Feedback tone="info">{text}</Feedback>;
}

export function roundText({ round, fills, openOrders }: RoundReport): string {
  if (fills.length > 0) {
    const parts = fills.map((f) => `${playerBought(f) ? 'bought' : 'sold'} ${f.quantity} at ${f.priceTicks} ticks`);
    return `Round ${round}: you ${parts.join(', ')}.`;
  }
  return openOrders === 0
    ? `Round ${round}: no fills. You had no open orders at the end of the round, so nobody could trade with you.`
    : `Round ${round}: no fills. Nobody traded at your prices; your open orders are still waiting.`;
}
