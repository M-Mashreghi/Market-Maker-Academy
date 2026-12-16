import { useMemo, useState, useSyncExternalStore } from 'react';
import { createGameAdapter } from '../../app/gameAdapter';
import { hrefFor } from '../../app/routes';
import { formatMinor } from '../../core/domain';
import { Feedback, Panel } from '../../shared/ui';
import { PriceChart } from '../market/PriceChart';
import { TradingDesk } from '../desk/TradingDesk';
import { findMode } from './modes';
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

  return <LiveRun key={runId} run={run} />;
}

function LiveRun({ run }: { readonly run: StartedRun }) {
  const [adapter] = useState(() => createGameAdapter(run.api, run.state));
  const { view, samples } = useSyncExternalStore(adapter.subscribe, adapter.getSnapshot);
  const { metadata } = run;
  const mode = findMode(metadata.modeId);
  const scenario = mode?.scenario;
  const bestBid = view.bids[0];
  const bestAsk = view.asks[0];
  return (
    <>
      <Feedback tone="success">
        {metadata.modeTitle}: round 1 is ready. The market opens at simulated time 0.
      </Feedback>
      <Panel title="Market now">
        <dl className="mode-facts">
          <div>
            <dt>Best bid</dt>
            <dd>{bestBid === undefined ? 'No buy orders' : `${bestBid.priceTicks} ticks for ${bestBid.quantity} units`}</dd>
          </div>
          <div>
            <dt>Best ask</dt>
            <dd>{bestAsk === undefined ? 'No sell orders' : `${bestAsk.priceTicks} ticks for ${bestAsk.quantity} units`}</dd>
          </div>
        </dl>
      </Panel>
      {scenario !== undefined && (
        <PriceChart samples={samples} durationMs={scenario.durationVirtualSec * 1_000} initialTicks={scenario.asset.initialMidTicks} myOrders={view.myOrders} myFills={view.myFills} />
      )}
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
      {scenario !== undefined && <TradingDesk adapter={adapter} view={view} scenario={scenario} fees={mode?.engineOptions.fees} />}
      <Feedback tone="info">
        The market clock does not advance yet in this build, so open orders wait at simulated time 0. Round controls
        come next.
      </Feedback>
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
