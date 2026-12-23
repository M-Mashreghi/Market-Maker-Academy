import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { GameAdapter } from '../../app/adapter';
import { createGameAdapter } from '../../app/gameAdapter';
import { browserTimer, createSessionClock, PRACTICE_CLOCK } from '../../app/sessionClock';
import { hrefFor } from '../../app/routes';
import { Button, Feedback, Panel, singleClick } from '../../shared/ui';
import { AccountPanel } from '../account/AccountPanel';
import { RiskAnnouncer } from '../account/RiskAnnouncer';
import { TradeLog, type EventRequest } from '../account/TradeLog';
import { Coach } from '../coach/Coach';
import { DepthView } from '../market/DepthView';
import { PriceChart } from '../market/PriceChart';
import { DeskSummary } from '../desk/DeskSummary';
import { DeskShortcuts } from '../settings/DeskShortcuts';
import { TradingDesk } from '../desk/TradingDesk';
import { saveFinishedRun } from '../runs/savedRuns';
import { findMode, type GameMode } from './modes';
import { OnTheWay } from './OnTheWay';
import { RoundControls } from './RoundControls';
import { startRunFromId, type StartedRun } from './runSetup';

/**
 * Trading desk entry (TASK-2.2.4). The run id in the URL is rebuilt into a
 * started run, so the first round is ready without sign-up and the same link
 * always opens the same market. Everything shown comes from the engine's
 * player view through the game adapter (src/app/gameAdapter.ts).
 */
export function RunScreen({ runId }: { readonly runId: string }) {
  const run = useMemo(() => startRunFromId(runId), [runId]);
  const [attempt, setAttempt] = useState(1);

  if ('error' in run) {
    return (
      <>
        <Feedback tone="warning">
          The run link <code>{runId}</code> does not open a run. {run.error}
        </Feedback>
        <ul className="screen-links">
          <li>
            <a href={hrefFor('play')}>Start a new run</a>
          </li>
        </ul>
      </>
    );
  }

  const mode = findMode(run.metadata.modeId);
  return mode === undefined ? null : <LiveRun key={`${runId}/${attempt}`} run={run} mode={mode} onRestart={() => setAttempt(attempt + 1)} />;
}

function LiveRun({ run, mode, onRestart }: { readonly run: StartedRun; readonly mode: GameMode; readonly onRestart: () => void }) {
  const { scenario } = mode;
  const durationMs = scenario.durationVirtualSec * 1_000;
  const [{ adapter, clock }] = useState(() => {
    const created = createGameAdapter(run.api, run.state, { latencyMs: mode.latencyMs });
    return { adapter: created, clock: createSessionClock(created, durationMs, PRACTICE_CLOCK, browserTimer, mode.checkpoints) };
  });
  const { view, events } = useSyncExternalStore(adapter.subscribe, adapter.getSnapshot);
  const clockState = useSyncExternalStore(clock.subscribe, clock.getState);
  useEffect(() => () => clock.dispose(), [clock]);
  const { metadata } = run;
  const [eventRequest, setEventRequest] = useState<EventRequest | null>(null);
  const finished = clockState.phase === 'finished';
  const debriefLink = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!finished) return;
    saveFinishedRun({ runId: metadata.runId, result: adapter.finish(), snapshot: adapter.getSnapshot(), reveal: adapter.reveal() });
    // The pressed button is gone now; keep keyboard users next to what comes next.
    if (document.activeElement === null || document.activeElement === document.body) debriefLink.current?.focus();
  }, [finished, adapter, metadata.runId]);
  return (
    <>
      {view.now === 0 && clockState.phase === 'held' && (
        <Feedback tone="success">
          {metadata.modeTitle}: round 1 is ready. Place a quote, then start the clock.
        </Feedback>
      )}
      <RoundControls clock={clock} state={clockState} now={view.now} durationMs={durationMs} />
      {finished && (
        <p className="quote-controls">
          <a ref={debriefLink} className="ui-button ui-button--primary link-button" href={hrefFor('result', { runId: metadata.runId })}>
            See your debrief
          </a>
          <Button variant="secondary" onClick={singleClick(onRestart)}>
            Play the same market again
          </Button>
        </p>
      )}
      <Coach events={events} view={view} scenario={scenario} fees={mode.engineOptions.fees} onShowEvent={(seq) => setEventRequest({ seq })} />
      <DeskPanels adapter={adapter} mode={mode} request={eventRequest} />
      <Panel title="Run record">
        <dl className="mode-facts">
          <div>
            <dt>Mode</dt>
            <dd>{metadata.modeTitle}</dd>
          </div>
          <div>
            <dt>Scenario</dt>
            <dd>
              {metadata.scenarioId}, version {metadata.scenarioVersion} (scenario file schema {metadata.scenarioSchemaVersion})
            </dd>
          </div>
          <div>
            <dt>Engine version</dt>
            <dd>{metadata.engineVersion}</dd>
          </div>
          <div>
            <dt>Seed</dt>
            <dd>
              <code>{metadata.seed}</code>
            </dd>
          </div>
        </dl>
        <p className="muted">Open this link again to get exactly the same market: same scenario, engine and seed.</p>
      </Panel>
    </>
  );
}

/** The desk itself: account, quote entry, orders on the way, book, chart and trade log. Shared by practice runs and timed exams. */
export function DeskPanels({ adapter, mode, request }: { readonly adapter: GameAdapter; readonly mode: GameMode; readonly request: EventRequest | null }) {
  const { view, samples, events } = useSyncExternalStore(adapter.subscribe, adapter.getSnapshot);
  const { scenario } = mode;
  const durationMs = scenario.durationVirtualSec * 1_000;
  const root = useRef<HTMLDivElement>(null);
  return (
    <div ref={root}>
      <DeskSummary view={view} scenario={scenario} root={root} />
      <RiskAnnouncer view={view} scenario={scenario} />
      <div className="desk-layout">
        <div>
          <AccountPanel view={view} scenario={scenario} />
          <TradingDesk adapter={adapter} view={view} scenario={scenario} fees={mode.engineOptions.fees} />
          <OnTheWay snapshot={adapter.getSnapshot()} />
        </div>
        <div>
          <DepthView view={view} tickValueMinor={mode.scenario.asset.tickValueMinor} />
          <PriceChart samples={samples} durationMs={durationMs} initialTicks={scenario.asset.initialMidTicks} myOrders={view.myOrders} myFills={view.myFills} />
        </div>
      </div>
      <TradeLog events={events} samples={samples} scenario={scenario} request={request} />
      <DeskShortcuts />
    </div>
  );
}
