// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { playPolicy } from '../../app/referencePolicies';
import { fillRows } from '../account/account';
import { AccountChart } from '../analytics/AccountChart';
import { compatibility } from '../analytics/compare';
import { metricsOfRun } from '../analytics/fromRun';
import { compareWithBenchmarks } from '../benchmark/bots';
import { findMode } from '../play/modes';
import { recordOfRun } from '../replay/replayRecord';
import { buildTimeline } from '../replay/timeline';
import type { FinishedRun } from './finishedRuns';
import { BenchmarkPanel, candidateOf, ComparePanel, SharePanel, shareText } from './ResultPanels';

afterEach(cleanup);
const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');
const finished = (seed: string, half = 3): FinishedRun => {
  const r = playPolicy(mode, seed, { name: 'p', halfSpreadTicks: half, size: 1, requoteEverySec: 10 });
  return { runId: `classic-${seed}`, result: r.result, snapshot: r.snapshot, reveal: r.reveal };
};
const a = finished('panels000001');
const b = finished('panels000002', 2);

describe('results panels (TASK-6.5)', () => {
  it('benchmark comparison lists the player, no action and both rules, with the counterfactual caveat (6.5.1)', () => {
    const c = compareWithBenchmarks(mode, { events: a.snapshot.events, samples: a.snapshot.samples, result: a.result });
    render(<BenchmarkPanel comparison={c} />);
    const table = screen.getByRole('table', { name: /not added into one score/ });
    expect(within(table).getAllByRole('rowheader').map((h) => h.textContent)).toEqual(['You', 'No action', 'Fixed-spread bot', 'Inventory-aware bot']);
    expect(screen.getByText(/the rules' fills are not what yours would have been/)).toBeInTheDocument();
    expect(screen.getByText(/of the position limit/)).toBeInTheDocument();
  });

  it('compares two runs of the same rules, and refuses other engine or scenario versions with the reason (6.5.2)', async () => {
    const user = userEvent.setup();
    render(<ComparePanel run={a} mode={mode} others={[candidateOf(b)]} />);
    await user.selectOptions(screen.getByLabelText('Run to compare'), b.runId);
    const table = screen.getByRole('table', { name: 'This run against the chosen run' });
    expect(within(table).getByRole('rowheader', { name: 'Fills' }).closest('tr')).toHaveTextContent(`Fills${a.result.fillCount}${b.result.fillCount}`);
    expect(screen.getByText(/different seeds/)).toBeInTheDocument();
    cleanup();
    const old: FinishedRun = { ...b, runId: 'classic-old000001', result: { ...b.result, engineVersion: '0.2.0' } };
    render(<ComparePanel run={a} mode={mode} others={[candidateOf(old)]} />);
    fireEvent.change(screen.getByLabelText('Run to compare'), { target: { value: old.runId } });
    expect(screen.getByText(/These runs cannot be compared\. These runs used different engine versions \(0\.3\.0 and 0\.2\.0\)/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(compatibility(a.result, { ...a.result, scenarioVersion: 9 })).toEqual({ ok: false, reason: `These runs used different versions of scenario ${a.result.scenarioId} (${a.result.scenarioVersion} and 9).` });
    expect(compatibility(a.result, { ...a.result, scenarioId: 'S99' })).toMatchObject({ ok: false });
    expect(compatibility(a.result, a.result)).toEqual({ ok: true, sameSeed: true });
    cleanup();
    render(<ComparePanel run={a} mode={mode} others={[]} />);
    expect(screen.getByText(/Finish or import another run/)).toBeInTheDocument();
  });

  it('equity and position charts step through fills by keyboard, with a table of the same facts (6.5.3)', async () => {
    const user = userEvent.setup();
    const m = metricsOfRun(a.snapshot.events, a.snapshot.samples, a.result, mode.scenario);
    const rows = fillRows(a.snapshot.events, mode.scenario);
    expect(rows.length).toBeGreaterThan(1);
    render(<AccountChart curve={m.equityCurve} fills={rows} durationMs={a.result.endedAtMs} startEquityMinor={m.equityCurve[0]?.equityMinor ?? 0} startInventory={mode.scenario.portfolio.initialInventory} />);
    const slider = screen.getByRole('slider', { name: 'Step through your fills on the equity and position charts' });
    slider.focus();
    await user.keyboard('{ArrowRight}');
    const first = rows[0];
    if (first === undefined) throw new Error('fill');
    expect(slider.getAttribute('aria-valuetext')).toMatch(new RegExp(`^Fill 1 of ${rows.length}, event ${first.eventSeq}, at `));
    await user.keyboard('{End}');
    expect(slider.getAttribute('aria-valuetext')).toMatch(new RegExp(`^Fill ${rows.length} of ${rows.length}`));
    expect(within(screen.getByRole('table', { name: 'Your account after each fill' })).getAllByRole('row')).toHaveLength(rows.length + 1);
  });

  it('share summary leaves out the seed and details by default and never claims verification (6.5.4)', async () => {
    const user = userEvent.setup();
    const copy = vi.fn(() => Promise.resolve());
    expect(shareText(a, mode, { includeSeed: false, includeDetails: false })).not.toContain(a.result.seed);
    render(<SharePanel run={a} mode={mode} copy={copy} />);
    const text = screen.getByLabelText('Summary text');
    expect(text).toHaveValue(shareText(a, mode, { includeSeed: false, includeDetails: false }));
    expect((text as HTMLTextAreaElement).value).toContain('Local, unverified personal result; not a ranking.');
    await user.click(screen.getByLabelText(/A challenge link with the seed/));
    expect((text as HTMLTextAreaElement).value).toContain(`seed ${a.result.seed}`);
    // The link opens the same market through a checked challenge code (TASK-7.2).
    expect((text as HTMLTextAreaElement).value).toMatch(new RegExp(`#/challenge/c1_classic_${mode.scenario.version}_${a.result.seed}_[0-9a-f]{6}$`, 'm'));
    await user.click(screen.getByRole('button', { name: 'Copy summary' }));
    expect(copy).toHaveBeenCalledWith((text as HTMLTextAreaElement).value);
    expect(await screen.findByText('Copied.')).toBeInTheDocument();
    cleanup();
    render(<SharePanel run={a} mode={mode} copy={() => Promise.reject(new Error('blocked'))} />);
    await user.click(screen.getByRole('button', { name: 'Copy summary' }));
    expect(await screen.findByText(/select the text above and copy it/)).toBeInTheDocument();
  });

  it('metrics agree with the raw run record: re-simulated events give the same fills, fill ratio and profit sources', () => {
    const t = buildTimeline(recordOfRun(a.runId, 'classic', a.result));
    if (!t.ok) throw new Error(t.reason);
    expect(fillRows(t.events, mode.scenario)).toEqual(fillRows(a.snapshot.events, mode.scenario));
    const live = metricsOfRun(a.snapshot.events, a.snapshot.samples, a.result, mode.scenario);
    const raw = metricsOfRun(t.events, [], t.result, mode.scenario);
    expect(raw.pnl).toEqual(live.pnl);
    expect(raw.fillRatio).toEqual(live.fillRatio);
    expect(raw.rejectedOrders).toBe(live.rejectedOrders);
    expect(raw.pnl.pnlMinor).toBe(a.result.valuation.pnlMinor);
  });
});
