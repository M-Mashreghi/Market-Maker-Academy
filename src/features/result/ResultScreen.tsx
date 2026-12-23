import { useMemo } from 'react';
import { hrefFor } from '../../app/routes';
import { Feedback, Panel } from '../../shared/ui';
import { money, signedMoney } from '../account/account';
import { TradeLog } from '../account/TradeLog';
import { PriceChart } from '../market/PriceChart';
import { clockText } from '../market/series';
import { findMode, type GameMode } from '../play/modes';
import { parseRunId } from '../play/runSetup';
import { debriefOf, type Debrief } from './debrief';
import { listFinishedRuns, type FinishedRun } from './finishedRuns';
import { appRuns, type RunStore } from '../runs/runStore';
import { restoreRun, useFinishedRun } from '../runs/savedRuns';
import { BenchmarkPanel, candidateOf, ComparePanel, type CompareCandidate } from './ResultPanels';
import { SharePanel } from '../share/SharePanel';
import { AccountChart } from '../analytics/AccountChart';
import { compareWithBenchmarks } from '../benchmark/bots';
import { RevealPanel } from './RevealPanel';
import { metricsOfRun } from '../analytics/fromRun';
import { MetricsPanel } from '../analytics/MetricsPanel';
import { DiagnosesPanel } from '../analytics/DiagnosesPanel';
import { diagnose, diagnosticInputOfRun } from '../analytics/diagnostics';

/** Debrief of a finished run (TASK-2.7.4). */
export function ResultScreen({ runId, store }: { readonly runId: string; readonly store?: RunStore }) {
  const found = useFinishedRun(runId, store);
  const parsed = parseRunId(runId);
  if (found.status === 'loading') return <p role="status">Loading saved runs from this browser.</p>;
  if (found.status === 'invalid') return <Feedback tone="error">The saved run <code>{runId}</code> cannot be shown: {found.reason}</Feedback>;
  if (found.status === 'missing' || !parsed.ok) {
    return (
      <>
        <Feedback tone="warning">
          No finished or saved run <code>{runId}</code> exists in this browser. Saved runs are listed under My progress, where you can also import a run file.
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
  const mode = findMode(parsed.mode.id) as GameMode;
  return (
    <>
      {found.restored && <Feedback tone="info">This debrief was rebuilt from a saved run by replaying its recorded actions; every digest matched. Path measures use one-second steps, so the largest fall can differ slightly from the live debrief.</Feedback>}
      <DebriefView run={found.run} mode={mode} store={store} />
    </>
  );
}

function DebriefView({ run, mode, store = appRuns() }: { readonly run: FinishedRun; readonly mode: GameMode; readonly store?: RunStore | undefined }) {
  const d = useMemo(() => debriefOf(run.snapshot, run.result, mode), [run, mode]);
  const diagnoses = useMemo(() => diagnose(diagnosticInputOfRun(run.snapshot.events, run.snapshot.samples, run.result, mode.scenario)), [run, mode]);
  const benchmark = useMemo(() => compareWithBenchmarks(mode, { events: run.snapshot.events, samples: run.snapshot.samples, result: run.result }), [run, mode]);
  const candidates = useMemo(() => compareCandidates(run, store), [run, store]);
  const metrics = useMemo(() => metricsOfRun(run.snapshot.events, run.snapshot.samples, run.result, mode.scenario), [run, mode]);
  const { result } = d;
  const { view, samples, events } = run.snapshot;
  const { scenario } = mode;
  const durationMs = scenario.durationVirtualSec * 1_000;
  const pnl = result.valuation.pnlMinor;
  return (
    <>
      <p className="headline">
        {pnl === 0 ? 'You finished level.' : `You ${pnl > 0 ? 'made' : 'lost'} ${money(Math.abs(pnl))}.`}
      </p>
      <p>
        {mode.title}, {result.endedAtMs < durationMs ? `ended early at ${clockText(result.endedAtMs)}` : `full session of ${clockText(durationMs)}`}, {result.fillCount} {result.fillCount === 1 ? 'fill' : 'fills'}.
      </p>
      <Panel title="One thing to work on">
        <p>{d.lesson}</p>
      </Panel>
      <DiagnosesPanel diagnoses={diagnoses} />
      <p className="quote-controls">
        <a className="ui-button ui-button--primary link-button" href={hrefFor('play-run', { runId: run.runId })}>
          Play the same market again
        </a>
        <a className="ui-button ui-button--secondary link-button" href={hrefFor('replay', { runId: run.runId })}>
          Watch the replay
        </a>
        <a className="ui-button ui-button--secondary link-button" href={hrefFor('play')}>
          Choose a new run
        </a>
      </p>
      <Panel title="Final account">
        <dl className="mode-facts">
          <Fact name="Cash">{money(result.finalPortfolio.cashMinor)}</Fact>
          <Fact name="Inventory">{result.finalPortfolio.position} units</Fact>
          <Fact name="Final price">{result.valuation.markTicks} ticks</Fact>
          <Fact name="Equity">{money(result.valuation.equityMinor)}</Fact>
          <Fact name="Profit or loss">{signedMoney(pnl)}</Fact>
          <Fact name="Fees paid">{money(result.totalFeesMinor)}</Fact>
        </dl>
        <p className="muted">Units you still hold are valued at the final price, not sold.</p>
      </Panel>
      <Measures d={d} max={scenario.portfolio.maxAbsInventory} />
      <Sources d={d} />
      <MetricsPanel metrics={metrics} />
      <BenchmarkPanel comparison={benchmark} />
      <Objectives d={d} mode={mode} />
      {d.chapters.length > 0 && <Chapters d={d} />}
      {run.reveal !== null && <RevealPanel reveal={run.reveal} informedTrader={scenario.agents.some((a) => a.type === 'informed_trader')} />}
      <PriceChart samples={samples} durationMs={durationMs} initialTicks={scenario.asset.initialMidTicks} myOrders={view.myOrders} myFills={view.myFills} />
      <AccountChart curve={metrics.equityCurve} fills={d.rows} durationMs={result.endedAtMs} startEquityMinor={scenario.portfolio.initialCashMinor + scenario.portfolio.initialInventory * scenario.asset.initialMidTicks * scenario.asset.tickValueMinor} startInventory={scenario.portfolio.initialInventory} />
      <TradeLog events={events} samples={samples} scenario={scenario} />
      <ComparePanel run={run} mode={mode} others={candidates} />
      <SharePanel run={run} mode={mode} curve={metrics.equityCurve} />
      <Panel title="Run record">
        <dl className="mode-facts">
          <Fact name="Scenario">{result.scenarioId}, version {result.scenarioVersion}</Fact>
          <Fact name="Engine version">{result.engineVersion}</Fact>
          <Fact name="Seed"><code>{result.seed}</code></Fact>
          <Fact name="Result digest"><code className="digest">{result.finalResultDigest}</code></Fact>
        </dl>
        <p className="muted">This result was computed in your browser. It is not verified or ranked.</p>
      </Panel>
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

/** Per-chapter results (TASK-4.6): each chapter is scored on its own, and the totals are the run's. */
function Chapters({ d }: { readonly d: Debrief }) {
  const total = d.chapters.reduce((n, c) => n + c.pnlMinor, 0);
  const best = [...d.chapters].sort((a, b) => b.pnlMinor - a.pnlMinor)[0];
  const worst = [...d.chapters].sort((a, b) => a.pnlMinor - b.pnlMinor)[0];
  return (
    <Panel title="Chapter by chapter">
      <p>
        Your best chapter was {best?.title} ({signedMoney(best?.pnlMinor ?? 0)}) and your hardest was {worst?.title} ({signedMoney(worst?.pnlMinor ?? 0)}). A strategy that only works in one kind of market is fragile: compare how your fills and markouts changed between chapters.
      </p>
      <div className="table-scroll table-scroll--full" tabIndex={0} role="region" aria-label="Chapter results">
        <table className="measures">
          <caption>Results by chapter, adding up to the whole session</caption>
          <thead>
            <tr><th scope="col">Chapter</th><th scope="col">Time</th><th scope="col">Fills</th><th scope="col">Units traded</th><th scope="col">Average markout</th><th scope="col">Largest position</th><th scope="col">Profit or loss</th></tr>
          </thead>
          <tbody>
            {d.chapters.map((c) => (
              <tr key={c.fromMs}>
                <th scope="row">{c.title}</th>
                <td>{clockText(c.fromMs)} to {clockText(c.toMs)}</td>
                <td>{c.fills}</td>
                <td>{c.unitsTraded}</td>
                <td>{c.averageMarkoutTicks === null ? 'not measured' : `${c.averageMarkoutTicks >= 0 ? '+' : ''}${c.averageMarkoutTicks.toFixed(1)} ticks`}</td>
                <td>{c.largestPosition}</td>
                <td>{signedMoney(c.pnlMinor)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Whole session</th>
              <td>{clockText(d.chapters[0]?.fromMs ?? 0)} to {clockText(d.result.endedAtMs)}</td>
              <td>{d.chapters.reduce((n, c) => n + c.fills, 0)}</td>
              <td>{d.chapters.reduce((n, c) => n + c.unitsTraded, 0)}</td>
              <td>{d.averageMarkoutTicks === null ? 'not measured' : `${d.averageMarkoutTicks >= 0 ? '+' : ''}${d.averageMarkoutTicks.toFixed(1)} ticks`}</td>
              <td>{d.largestPosition}</td>
              <td>{signedMoney(total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </Panel>
  );
}

function Sources({ d }: { readonly d: Debrief }) {
  const { spreadMinor, inventoryMinor, feesMinor } = d.pnlSources;
  return (
    <Panel title="Where your profit or loss came from">
      <dl className="mode-facts">
        <Fact name="Spread earned on fills">{signedMoney(spreadMinor)}</Fact>
        <Fact name="Units held while the price moved">{signedMoney(inventoryMinor)}</Fact>
        <Fact name="Fees">{signedMoney(-feesMinor)}</Fact>
        <Fact name="Profit or loss">{signedMoney(d.result.valuation.pnlMinor)}</Fact>
      </dl>
      <p className="muted">
        Spread earned compares each fill with the last public price before it. Everything else, apart from fees, comes from the units you held, starting units included, as the price moved. Winning spreads can lose to a falling or rising price.
      </p>
    </Panel>
  );
}

function Objectives({ d, mode }: { readonly d: Debrief; readonly mode: GameMode }) {
  const tick = mode.scenario.asset.tickValueMinor;
  return (
    <Panel title="This scenario's objectives and risks">
      <ul>
        {mode.objectives.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ul>
      <p>
        Your largest position was {d.largestPosition} units against a limit of {mode.scenario.portfolio.maxAbsInventory}, and units held while the price moved {d.pnlSources.inventoryMinor < 0 ? 'cost you' : 'earned you'} {money(Math.abs(d.pnlSources.inventoryMinor))}.
      </p>
      {d.delay !== null && (
        <p>
          Each of your {d.delay.sent} commands took {d.delay.latencyMs / 1_000} seconds to reach the market.{' '}
          {d.delay.fillsWhileCanceling.length === 0
            ? 'None of your orders was filled while a cancel for it was on its way.'
            : `${d.delay.fillsWhileCanceling.length} ${d.delay.fillsWhileCanceling.length === 1 ? 'fill' : 'fills'} happened while your cancel for that order was still on its way, the first at ${clockText(d.delay.fillsWhileCanceling[0]?.at ?? 0)} at ${d.delay.fillsWhileCanceling[0]?.priceTicks} ticks.`}{' '}
          {d.delay.lateCancels > 0 ? `${d.delay.lateCancels} ${d.delay.lateCancels === 1 ? 'cancel' : 'cancels'} arrived after the order had already been filled.` : ''}{' '}
          {d.delay.dropped > 0 ? `${d.delay.dropped} ${d.delay.dropped === 1 ? 'command was' : 'commands were'} still on the way when the session ended and never reached the market.` : ''}
        </p>
      )}
      {d.queueLosses.length > 0 && (
        <p>
          {d.queueLosses.length} {d.queueLosses.length === 1 ? 'trade' : 'trades'} between other traders happened at a price where your order was already waiting. The first: at {clockText(d.queueLosses[0]?.at ?? 0)} a trade at {d.queueLosses[0]?.priceTicks} ticks, while your {d.queueLosses[0]?.side} order {d.queueLosses[0]?.orderId} (event {d.queueLosses[0]?.acceptedSeq}) rested at that price. Orders at the same price fill in the order they arrived, so an earlier order at your price was filled instead. A better price, or keeping your place in the queue, wins such trades.
        </p>
      )}
      {d.newsMoments.length > 0 && (
        <>
          <p>Public news and what your position did then:</p>
          <ul>
            {d.newsMoments.map((m) => (
              <li key={m.eventSeq}>
                At {clockText(m.at)} (event {m.eventSeq}): <q>{m.headline}</q>. You held {m.position} units.
                {m.markLater === null
                  ? ' The session ended within 10 seconds.'
                  : ` The public price went from ${m.markBefore} to ${m.markLater} ticks in the next 10 seconds, which changed the value of those units by ${signedMoney((m.markLater - m.markBefore) * m.position * tick)}.`}
              </li>
            ))}
          </ul>
        </>
      )}
    </Panel>
  );
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

function Measures({ d, max }: { readonly d: Debrief; readonly max: number }) {
  const { stats } = d;
  const rows: readonly (readonly [string, string, string])[] = [
    ['Compared with doing nothing', d.doNothingPnlMinor === null ? 'Not available' : `${signedMoney(d.result.valuation.pnlMinor - d.doNothingPnlMinor)} (doing nothing: ${signedMoney(d.doNothingPnlMinor)})`, 'The same market and seed, run again without any of your orders. Your orders change the market a little, so the two runs are not identical apart from you.'],
    ['Largest fall in equity', money(d.drawdownMinor), 'The biggest drop from an earlier high point of your equity. Smaller means a steadier session.'],
    ['Time quoting both sides', percent(d.twoSidedShare), 'Share of the session with at least one buy and one sell order open. A market maker aims to keep this high.'],
    ['Share of quantity filled', stats.quantityPlaced === 0 ? 'No orders placed' : `${percent(stats.quantityFilled / stats.quantityPlaced)} (${stats.quantityFilled} of ${stats.quantityPlaced} units)`, 'Units traded out of all units in accepted orders, canceled orders included.'],
    ['Largest position', `${d.largestPosition} units (limit ${max})`, 'The most units you held or were short at any moment, starting units included.'],
    ['Price move after your fills', d.averageMarkoutTicks === null ? 'Not available' : `${d.averageMarkoutTicks > 0 ? '+' : ''}${d.averageMarkoutTicks.toFixed(1)} ticks on average (${d.markoutCount} ${d.markoutCount === 1 ? 'fill' : 'fills'})`, 'Public price 10 seconds after each fill against your fill price. Plus is in your favor. Fills in the last 10 seconds are left out. A minus is a warning sign, not proof that someone knew more.'],
  ];
  return (
    <Panel title="How this result is measured">
      <p>
        Profit alone can be luck, so there is no single score. Read these together: a good session quotes both sides,
        keeps the position small and does not depend on the price going your way.
      </p>
      <div className="table-scroll table-scroll--full" tabIndex={0} role="region" aria-label="Result measures">
        <table className="measures">
          <caption>Your measures and what they mean</caption>
          <thead>
            <tr><th scope="col">Measure</th><th scope="col">You</th><th scope="col">What it means</th></tr>
          </thead>
          <tbody>
            {rows.map(([name, value, meaning]) => (
              <tr key={name}><th scope="row">{name}</th><td>{value}</td><td>{meaning}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

/** Runs of this tab first, then saved runs not already listed (rebuilt only when chosen). */
function compareCandidates(run: FinishedRun, store: RunStore): CompareCandidate[] {
  const live = listFinishedRuns().filter((r) => r.runId !== run.runId);
  const saved = store
    .list()
    .filter((r) => r.runId !== run.runId && !live.some((l) => l.runId === r.runId))
    .map((r): CompareCandidate => {
      const parsed = parseRunId(r.runId);
      return {
        runId: r.runId,
        label: `${parsed.ok ? parsed.mode.title : r.scenarioId}, seed ${r.seed} (saved run)`,
        rules: r,
        load: () => {
          const restored = restoreRun(r);
          return restored.ok ? restored.run : { error: restored.reason };
        },
      };
    });
  return [...live.map(candidateOf), ...saved];
}
