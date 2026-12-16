import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createGameAdapter } from '../../app/gameAdapter';
import { createSessionClock } from '../../app/sessionClock';
import { hrefFor } from '../../app/routes';
import { formatMinor } from '../../core/domain';
import { Feedback, Panel } from '../../shared/ui';
import { DepthView } from '../market/DepthView';
import { PriceChart } from '../market/PriceChart';
import { TradingDesk } from '../desk/TradingDesk';
import { findMode, type GameMode } from './modes';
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
  return mode === undefined ? null : <LiveRun key={runId} run={run} mode={mode} />;
}

function LiveRun({ run, mode }: { readonly run: StartedRun; readonly mode: GameMode }) {
  const { scenario } = mode;
  const durationMs = scenario.durationVirtualSec * 1_000;
  const [{ adapter, clock }] = useState(() => {
    const created = createGameAdapter(run.api, run.state);
    return { adapter: created, clock: createSessionClock(created, durationMs) };
  });
  const { view, samples } = useSyncExternalStore(adapter.subscribe, adapter.getSnapshot);
  const clockState = useSyncExternalStore(clock.subscribe, clock.getState);
  useEffect(() => () => clock.dispose(), [clock]);
  const { metadata } = run;
  return (
    <>
      {view.now === 0 && clockState.phase === 'held' && (
        <Feedback tone="success">
          {metadata.modeTitle}: round 1 is ready. Place a quote, then start the clock.
        </Feedback>
      )}
      <RoundControls clock={clock} state={clockState} now={view.now} durationMs={durationMs} />
      <div className="desk-layout">
        <div>
          <Panel title="Your account">
            <dl className="mode-facts">
              <div>
                <dt>Cash</dt>
                <dd>{formatMinor(view.portfolio.cashMinor)}</dd>
              </div>
              <div>
                <dt>Inventory</dt>
                <dd>{view.portfolio.position} units</dd>
              </div>
            </dl>
          </Panel>
          <TradingDesk adapter={adapter} view={view} scenario={scenario} fees={mode.engineOptions.fees} />
        </div>
        <div>
          <DepthView view={view} />
          <PriceChart samples={samples} durationMs={durationMs} initialTicks={scenario.asset.initialMidTicks} myOrders={view.myOrders} myFills={view.myFills} />
        </div>
      </div>
      <Panel title="Run record">
        <dl className="mode-facts">
          <div>
            <dt>Mode</dt>
            <dd>{metadata.modeTitle}</dd>
          </div>
          <div>
            <dt>Scenario</dt>
            <dd>
              {metadata.scenarioId}, version {metadata.scenarioVersion}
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
