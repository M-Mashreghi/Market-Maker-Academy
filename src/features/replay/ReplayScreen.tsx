import { useEffect, useMemo, useState } from 'react';
import { hrefFor } from '../../app/routes';
import { browserTimer, type Timer } from '../../app/sessionClock';
import { PLAYER_ACTOR_ID, type DomainEvent } from '../../core/types';
import { Button, Feedback, Panel } from '../../shared/ui';
import { accountValue, money, signedMoney } from '../account/account';
import { clockText } from '../market/series';
import { parseRunId } from '../play/runSetup';
import type { RunStore } from '../runs/runStore';
import { useRunRecord } from '../runs/savedRuns';
import type { ReplayRecord } from './replayRecord';
import { buildTimeline, type ReplayFrame, type Timeline } from './timeline';

export const SPEEDS = [1, 2, 4, 8] as const;

/**
 * Replay of a finished run (TASK-6.1.3). The run is re-simulated from its
 * record and checked against the recorded digests before anything is shown;
 * then the player can scrub, step, play at a chosen speed and jump between
 * fills. Only what the player saw during the run is shown.
 */
export function ReplayScreen({ runId, timer = browserTimer, store }: { readonly runId: string; readonly timer?: Timer; readonly store?: RunStore }) {
  const found = useRunRecord(runId, store);
  const parsed = parseRunId(runId);
  if (found.status === 'loading') return <p role="status">Loading saved runs from this browser.</p>;
  if (found.status === 'missing') {
    return (
      <>
        <Feedback tone="warning">
          No finished or saved run <code>{runId}</code> exists in this browser, so there is nothing to replay. Saved runs are listed under My progress, where you can also import a run file.
        </Feedback>
        <ul className="screen-links">
          {parsed.ok && (
            <li>
              <a href={hrefFor('play-run', { runId })}>Play this market from the start</a>
            </li>
          )}
          <li>
            <a href={hrefFor('play')}>Start a new run</a>
          </li>
        </ul>
      </>
    );
  }
  return <RecordReplay record={found.record} timer={timer} />;
}

export function RecordReplay({ record, timer = browserTimer }: { readonly record: ReplayRecord; readonly timer?: Timer }) {
  const timeline = useMemo(() => buildTimeline(record), [record]);
  if (!timeline.ok) {
    return (
      <Feedback tone="error">
        This replay cannot be shown: {timeline.reason}
      </Feedback>
    );
  }
  return <Player record={record} timeline={timeline} timer={timer} />;
}

type ReadyTimeline = Extract<Timeline, { ok: true }>;

function Player({ record, timeline, timer }: { readonly record: ReplayRecord; readonly timeline: ReadyTimeline; readonly timer: Timer }) {
  const { frames, events, fills, mode, result } = timeline;
  const last = frames.length - 1;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const frame = frames[index] as ReplayFrame;
  const durationMs = (frames[last] as ReplayFrame).atMs;

  useEffect(() => {
    if (!playing) return undefined;
    // One frame per tick; a tick lasts one frame step of virtual time divided by the speed.
    const stepMs = Math.max(50, Math.round(1_000 / speed));
    return timer.every(stepMs, () => {
      setIndex((i) => {
        if (i >= last) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    });
  }, [playing, speed, timer, last]);

  const go = (i: number) => setIndex(Math.max(0, Math.min(last, i)));
  const prevFill = [...fills].reverse().find((f) => f.frameIndex < index);
  const nextFill = fills.find((f) => f.frameIndex > index);
  const value = accountValue(frame, mode.scenario);
  const bid = frame.bids[0];
  const ask = frame.asks[0];
  const recent = events.slice(Math.max(0, frame.eventCount - 6), frame.eventCount).reverse();

  return (
    <>
      <Feedback tone="success">
        Re-simulated from the seed and {record.actionLog.length} recorded {record.actionLog.length === 1 ? 'action' : 'actions'}: the result matches the recorded run exactly (engine {record.engineVersion}, {mode.title} version {record.scenarioVersion}). This checks the replay against the record; it does not prove a score to anyone else.
      </Feedback>
      <p>
        {mode.title}, seed <code>{record.seed}</code>. Final result {signedMoney(result.valuation.pnlMinor)} with {result.fillCount} {result.fillCount === 1 ? 'fill' : 'fills'}.
      </p>
      <Panel title="Timeline">
        <p>
          <label htmlFor="replay-scrub">
            Replay time: {clockText(frame.atMs)} of {clockText(durationMs)}
          </label>
          <br />
          <input
            id="replay-scrub"
            className="replay-scrub"
            type="range"
            min={0}
            max={last}
            step={1}
            value={index}
            aria-valuetext={`${clockText(frame.atMs)} of ${clockText(durationMs)}, ${frame.fillCount} of ${fills.length} fills`}
            onChange={(e) => {
              setPlaying(false);
              go(Number(e.target.value));
            }}
          />
        </p>
        <p className="quote-controls">
          <Button variant="primary" onClick={() => (index >= last ? (go(0), setPlaying(true)) : setPlaying(!playing))}>
            {playing ? 'Pause' : index >= last ? 'Play again' : 'Play'}
          </Button>
          <Button variant="secondary" disabled={index === 0} onClick={() => (setPlaying(false), go(index - 1))}>
            Step back
          </Button>
          <Button variant="secondary" disabled={index >= last} onClick={() => (setPlaying(false), go(index + 1))}>
            Step forward
          </Button>
          <Button variant="secondary" disabled={prevFill === undefined} onClick={() => prevFill !== undefined && (setPlaying(false), go(prevFill.frameIndex))}>
            Previous fill
          </Button>
          <Button variant="secondary" disabled={nextFill === undefined} onClick={() => nextFill !== undefined && (setPlaying(false), go(nextFill.frameIndex))}>
            Next fill
          </Button>
        </p>
        <fieldset className="replay-speed">
          <legend>Playback speed</legend>
          {SPEEDS.map((s) => (
            <label key={s}>
              <input type="radio" name="replay-speed" value={s} checked={speed === s} onChange={() => setSpeed(s)} /> {s}x
            </label>
          ))}
        </fieldset>
        {/* Only the play state is live; frame details would flood a screen reader during playback. */}
        <p role="status" className="muted">
          {playing ? `Playing at ${speed}x.` : 'Paused.'}
        </p>
        {frame.actionIndex !== null && <p>Your action {frame.actionIndex + 1} of {record.actionLog.length} happens here.</p>}
      </Panel>
      <Panel title={`At ${clockText(frame.atMs)}`}>
        <dl className="mode-facts">
          <Fact name="Best bid">{bid === undefined ? 'none' : `${bid.priceTicks} ticks (${bid.quantity})`}</Fact>
          <Fact name="Best ask">{ask === undefined ? 'none' : `${ask.priceTicks} ticks (${ask.quantity})`}</Fact>
          <Fact name="Market price">{frame.markTicks} ticks</Fact>
          <Fact name="Inventory">{frame.portfolio.position} units</Fact>
          <Fact name="Cash">{money(frame.portfolio.cashMinor)}</Fact>
          <Fact name="Equity">{money(value.equityMinor)}</Fact>
          <Fact name="Profit or loss">{signedMoney(value.pnlMinor)}</Fact>
          <Fact name="Fills so far">
            {frame.fillCount} of {fills.length}
          </Fact>
          <Fact name="Your resting orders">{frame.myOrders.length === 0 ? 'none' : frame.myOrders.map((o) => `${o.side} ${o.remaining} at ${o.kind === 'limit' ? o.priceTicks : 'market'}`).join(', ')}</Fact>
        </dl>
      </Panel>
      <Panel title="Latest events">
        {recent.length === 0 ? <p>Nothing has happened yet.</p> : (
          <ol className="replay-events" reversed>
            {recent.map((e) => (
              <li key={e.seq}>{eventText(e)}</li>
            ))}
          </ol>
        )}
      </Panel>
      <Panel title="Fills">
        {fills.length === 0 ? (
          <p>No order of yours traded in this run.</p>
        ) : (
          <ol className="replay-fills">
            {fills.map((f) => (
              <li key={f.number}>
                <Button variant="secondary" aria-current={index === f.frameIndex ? 'step' : undefined} onClick={() => (setPlaying(false), go(f.frameIndex))}>
                  Fill {f.number} at {clockText(f.atMs)}
                </Button>
              </li>
            ))}
          </ol>
        )}
      </Panel>
      <p className="quote-controls">
        <a className="ui-button ui-button--secondary link-button" href={hrefFor('result', { runId: record.runId })}>
          Back to the debrief
        </a>
      </p>
    </>
  );
}

function Fact({ name, children }: { readonly name: string; readonly children: React.ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function eventText(e: DomainEvent): string {
  const at = clockText(e.at);
  switch (e.type) {
    case 'run_started':
      return `${at}: the session started.`;
    case 'order_accepted':
      return `${at}: ${e.order.actorId === PLAYER_ACTOR_ID ? 'your' : 'a'} ${e.order.side} order for ${e.order.quantity} ${e.order.kind === 'limit' ? `at ${e.order.priceTicks}` : 'at market'} was accepted.`;
    case 'order_rejected':
      return `${at}: an order was refused: ${e.rejection.message}`;
    case 'order_canceled':
      return `${at}: ${e.actorId === PLAYER_ACTOR_ID ? 'your' : 'an'} order was cancelled.`;
    case 'order_expired':
      return `${at}: an order expired with ${e.unfilled} unfilled.`;
    case 'fill':
      return `${at}: ${e.fill.quantity} traded at ${e.fill.priceTicks} ticks.`;
    case 'news':
      return `${at}: news: ${e.headline}`;
    case 'fair_value_update':
      return `${at}: a public price update.`;
    case 'run_finished':
      return `${at}: the session ended at ${e.markTicks} ticks.`;
  }
}
