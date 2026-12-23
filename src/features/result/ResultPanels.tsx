import { useMemo, useState } from 'react';
import { hrefFor } from '../../app/routes';
import { Button, Feedback, Panel } from '../../shared/ui';
import { money, signedMoney } from '../account/account';
import { compatibility, type RunRules } from '../analytics/compare';
import { challengeCode, challengeLink, currentPageUrl } from '../daily/challengeCode';
import { metricsOfRun } from '../analytics/fromRun';
import type { BenchmarkComparison, ScoreVector } from '../benchmark/bots';
import { clockText } from '../market/series';
import type { GameMode } from '../play/modes';
import { parseRunId } from '../play/runSetup';
import type { FinishedRun } from './finishedRuns';

const share = (x: number) => `${Math.round(x * 100)}%`;

/** The player against doing nothing and two simple rules on the same market (TASK-6.5.1). */
export function BenchmarkPanel({ comparison }: { readonly comparison: BenchmarkComparison }) {
  const rows: [string, ScoreVector][] = [['You', comparison.player], ['No action', comparison.idle], ...comparison.bots.map((b): [string, ScoreVector] => [b.bot.name, b.vector])];
  const { resultPosition, exposureShareOfLimit } = comparison.normalized;
  return (
    <Panel title="Compared with simple rules on the same market">
      <p>
        {resultPosition.available
          ? `On a scale where doing nothing is 0 and the better rule is 1, your result is ${resultPosition.value.toFixed(2)}.`
          : resultPosition.reason}{' '}
        Your largest position change used {share(exposureShareOfLimit)} of the position limit.
      </p>
      <div className="table-scroll table-scroll--full" tabIndex={0} role="region" aria-label="Benchmark comparison table">
        <table className="measures">
          <caption>Each column is reported on its own; they are not added into one score</caption>
          <thead>
            <tr><th scope="col">Who</th><th scope="col">Profit or loss</th><th scope="col">Largest change from the start</th><th scope="col">Average change from the start</th><th scope="col">Both sides quoted</th></tr>
          </thead>
          <tbody>
            {rows.map(([name, v]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{signedMoney(v.pnlMinor)}</td>
                <td>{v.maxAbsChange} units</td>
                <td>{v.averageAbsChange.toFixed(2)} units</td>
                <td>{share(v.quoteAvailability)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="muted">
        {comparison.bots.map((b) => (
          <li key={b.bot.id}>{b.bot.name}: {b.bot.description}</li>
        ))}
      </ul>
      <p className="muted">
        The rules played the same seed, command delay and end time and saw only what you could see. The market's own path and news were the same, but other traders react to the orders in the book, so the rules' fills are not what yours would have been.
      </p>
    </Panel>
  );
}

/** A run that can be offered for comparison; saved runs are rebuilt only when chosen. */
export interface CompareCandidate {
  readonly runId: string;
  readonly label: string;
  readonly rules: RunRules;
  readonly load: () => FinishedRun | { readonly error: string };
}

export function candidateOf(r: FinishedRun): CompareCandidate {
  const parsed = parseRunId(r.runId);
  return { runId: r.runId, label: `${parsed.ok ? parsed.mode.title : r.result.scenarioId}, seed ${r.result.seed} (${signedMoney(r.result.valuation.pnlMinor)})`, rules: r.result, load: () => r };
}

/** Two finished runs side by side, only when they ran the same rules (TASK-6.5.2). */
export function ComparePanel({ run, mode, others }: { readonly run: FinishedRun; readonly mode: GameMode; readonly others: readonly CompareCandidate[] }) {
  const [otherId, setOtherId] = useState('');
  const candidate = others.find((o) => o.runId === otherId);
  const check = candidate === undefined ? null : compatibility(run.result, candidate.rules);
  const loaded = useMemo(() => (candidate === undefined || check === null || !check.ok ? null : candidate.load()), [candidate, check]);
  const other = loaded !== null && 'runId' in loaded ? loaded : undefined;
  const pair = useMemo(() => {
    if (other === undefined) return null;
    const m = (r: FinishedRun) => metricsOfRun(r.snapshot.events, r.snapshot.samples, r.result, mode.scenario);
    return [m(run), m(other)] as const;
  }, [run, other, mode]);
  if (others.length === 0) {
    return (
      <Panel title="Compare with another run">
        <p>Finish or import another run to compare it with this one. Saved runs are listed under My progress.</p>
      </Panel>
    );
  }
  return (
    <Panel title="Compare with another run">
      <p>
        <label htmlFor="compare-run">Run to compare</label>{' '}
        <select id="compare-run" value={otherId} onChange={(e) => setOtherId(e.target.value)}>
          <option value="">Choose a finished run</option>
          {others.map((o) => (
            <option key={o.runId} value={o.runId}>{o.label}</option>
          ))}
        </select>
      </p>
      {check !== null && !check.ok && <Feedback tone="warning">These runs cannot be compared. {check.reason}</Feedback>}
      {loaded !== null && 'error' in loaded && <Feedback tone="error">The chosen saved run cannot be shown: {loaded.error}</Feedback>}
      {check !== null && check.ok && pair !== null && other !== undefined && (
        <>
          {!check.sameSeed && <p className="muted">The two runs used different seeds, so the market itself was different: compare habits, not exact amounts.</p>}
          <div className="table-scroll table-scroll--full" tabIndex={0} role="region" aria-label="Run comparison table">
            <table className="measures">
              <caption>This run against the chosen run</caption>
              <thead>
                <tr><th scope="col">Measure</th><th scope="col">This run</th><th scope="col">Chosen run</th></tr>
              </thead>
              <tbody>
                {(
                  [
                    ['Profit or loss', signedMoney(run.result.valuation.pnlMinor), signedMoney(other.result.valuation.pnlMinor)],
                    ['Fills', String(run.result.fillCount), String(other.result.fillCount)],
                    ['Fees', money(run.result.totalFeesMinor), money(other.result.totalFeesMinor)],
                    ['Largest fall in equity', ...pair.map((m) => (m.drawdown.available ? money(m.drawdown.value.amountMinor) : 'not available'))],
                    ['Largest position', ...pair.map((m) => (m.inventory.available ? `${m.inventory.value.maxAbsPosition} units` : 'not available'))],
                    ['Fill ratio', ...pair.map((m) => (m.fillRatio.available ? share(m.fillRatio.value.ratio) : 'not available'))],
                    ['Markout after 10 s', ...pair.map((m) => {
                      const h = m.markouts.find((x) => x.horizonMs === 10_000);
                      return h?.averageTicks.available ? `${h.averageTicks.value.toFixed(2)} ticks` : 'not available';
                    })],
                    ['Ended at', clockText(run.result.endedAtMs), clockText(other.result.endedAtMs)],
                  ] as const
                ).map(([name, a, b]) => (
                  <tr key={name}><th scope="row">{name}</th><td>{a}</td><td>{b}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <p><a href={hrefFor('result', { runId: other.runId })}>Open the chosen run's debrief</a></p>
        </>
      )}
    </Panel>
  );
}

export interface ShareOptions {
  /** A challenge link to the same market (it contains the seed). */
  readonly includeSeed: boolean;
  readonly includeDetails: boolean;
  /** This page's address, for the challenge link. */
  readonly pageUrl?: string;
}

/**
 * A plain-text summary to share (TASK-6.5.4). Defaults share the least:
 * no seed and no trade details unless the player ticks them; never an
 * account, a name or anything about the device. It says it is unverified.
 */
export function shareText(run: FinishedRun, mode: GameMode, options: ShareOptions): string {
  const r = run.result;
  const lines = [
    `Market Maker Academy: ${mode.title} (scenario ${r.scenarioId} v${r.scenarioVersion}, engine ${r.engineVersion}).`,
    `Result: ${signedMoney(r.valuation.pnlMinor)} with ${r.fillCount} ${r.fillCount === 1 ? 'fill' : 'fills'}.`,
  ];
  if (options.includeDetails) lines.push(`Ended at ${clockText(r.endedAtMs)} holding ${r.finalPortfolio.position} units; fees ${money(r.totalFeesMinor)}.`);
  if (options.includeSeed) lines.push(`Play the same market (seed ${r.seed}): ${challengeLink(options.pageUrl ?? '', challengeCode(mode.id, r.scenarioVersion, r.seed))}`);
  lines.push('Local, unverified personal result; not a ranking.');
  return lines.join('\n');
}

export function SharePanel({ run, mode, copy = (text: string) => navigator.clipboard.writeText(text) }: { readonly run: FinishedRun; readonly mode: GameMode; readonly copy?: (text: string) => Promise<void> }) {
  const [includeSeed, setIncludeSeed] = useState(false);
  const [includeDetails, setIncludeDetails] = useState(false);
  const [status, setStatus] = useState('');
  const text = shareText(run, mode, { includeSeed, includeDetails, pageUrl: currentPageUrl() });
  return (
    <Panel title="Share a summary">
      <p>Nothing is uploaded: copy the text and share it where you like. By default it leaves out the seed and trade details.</p>
      <fieldset className="share-options">
        <legend>Include</legend>
        <label><input type="checkbox" checked={includeSeed} onChange={(e) => setIncludeSeed(e.target.checked)} /> A challenge link with the seed, so others can play the same market</label>
        <label><input type="checkbox" checked={includeDetails} onChange={(e) => setIncludeDetails(e.target.checked)} /> End time, final position and fees</label>
      </fieldset>
      <label htmlFor="share-text">Summary text</label>
      <textarea id="share-text" className="share-text" readOnly rows={5} value={text} />
      <p>
        <Button
          variant="secondary"
          onClick={() => {
            copy(text).then(
              () => setStatus('Copied.'),
              () => setStatus('Copying is blocked here; select the text above and copy it.'),
            );
          }}
        >
          Copy summary
        </Button>{' '}
        <span role="status">{status}</span>
      </p>
    </Panel>
  );
}
