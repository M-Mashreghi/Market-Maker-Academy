// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SOURCE_URL } from '../../app/project';
import { playPolicy } from '../../app/referencePolicies';
import { metricsOfRun } from '../analytics/fromRun';
import { findMode } from '../play/modes';
import type { FinishedRun } from '../result/finishedRuns';
import { shareText, summaryCardSvg, UNVERIFIED } from './share';
import { SharePanel } from './SharePanel';

afterEach(cleanup);
const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');
const r = playPolicy(mode, 'sharing0001', { name: 'p', halfSpreadTicks: 3, size: 1, requoteEverySec: 10 });
const run: FinishedRun = { runId: 'classic-sharing0001', result: r.result, snapshot: r.snapshot, reveal: r.reveal };
const curve = metricsOfRun(r.snapshot.events, r.snapshot.samples, r.result, mode.scenario).equityCurve;
const RANKING = /rank(ed|ing)? #?\d|top \d+%|leaderboard position|verified (score|result)|global(ly)? (best|rank)/i;

describe('sharing (TASK-6.5.4, 7.5)', () => {
  it('builds text and an image from local analytics, private by default and always marked unverified (7.5.1, 7.5.3)', () => {
    const minimal = shareText(run, mode, { includeSeed: false, includeDetails: false });
    expect(minimal).not.toContain(r.result.seed);
    expect(minimal).toContain(UNVERIFIED);
    expect(minimal).not.toMatch(RANKING);
    const svg = summaryCardSvg(run, mode, curve, { includeSeed: false, includeDetails: false });
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
    expect(svg).toContain(`<desc id="d">${mode.title}`);
    expect(svg).toContain(UNVERIFIED);
    expect(svg).not.toContain(r.result.seed);
    expect(svg).toMatch(/<path d="M32\.0 [\d.]+L/);
    expect(svg).not.toMatch(RANKING);
    expect(summaryCardSvg(run, { ...mode, title: 'A <b>&"' }, curve, { includeSeed: true, includeDetails: true })).toContain('A &lt;b&gt;&amp;&quot;');
    expect(summaryCardSvg(run, mode, curve, { includeSeed: true, includeDetails: false })).toContain(`Seed ${r.result.seed}`);
  });

  it('offers a challenge link and a source link with attribution (7.5.2)', async () => {
    const user = userEvent.setup();
    render(<SharePanel run={run} mode={mode} curve={curve} share={null} />);
    const text = screen.getByLabelText('Summary text');
    expect((text as HTMLTextAreaElement).value).toContain(`Free and open source: ${SOURCE_URL}`);
    await user.click(screen.getByLabelText(/A link to the project's source code/));
    expect((text as HTMLTextAreaElement).value).not.toContain(SOURCE_URL);
    await user.click(screen.getByLabelText(/A challenge link with the seed/));
    expect((text as HTMLTextAreaElement).value).toMatch(new RegExp(`#/challenge/c1_classic_${mode.scenario.version}_${r.result.seed}_[0-9a-f]{6}$`, 'm'));
    expect(screen.getByText(/nobody can verify them, and there is no leaderboard or global ranking/)).toBeInTheDocument();
  });

  it('uses the share sheet where there is one, otherwise copy, with fallbacks for both (7.5.5)', async () => {
    const user = userEvent.setup();
    const share = vi.fn(() => Promise.resolve());
    const copy = vi.fn(() => Promise.resolve());
    const download = vi.fn();
    render(<SharePanel run={run} mode={mode} curve={curve} share={share} copy={copy} download={download} />);
    const value = (screen.getByLabelText('Summary text') as HTMLTextAreaElement).value;
    await user.click(screen.getByRole('button', { name: 'Share with another app' }));
    expect(share).toHaveBeenCalledWith({ title: 'Market Maker Academy run', text: value });
    expect(await screen.findByText('Shared.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy summary text' }));
    expect(copy).toHaveBeenCalledWith(value);
    await user.click(screen.getByRole('button', { name: 'Save summary image (SVG)' }));
    expect(download).toHaveBeenCalledWith('mma-summary-classic-sharing0001.svg', expect.stringContaining('<svg'), 'image/svg+xml');
    cleanup();
    const failing = vi.fn(() => Promise.reject(new Error('denied')));
    render(<SharePanel run={run} mode={mode} curve={curve} share={failing} copy={() => Promise.reject(new Error('blocked'))} />);
    await user.click(screen.getByRole('button', { name: 'Share with another app' }));
    expect(await screen.findByText('Sharing did not work here; copy the text instead.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy summary text' }));
    expect(await screen.findByText(/the text is selected, so copy it/)).toBeInTheDocument();
    cleanup();
    render(<SharePanel run={run} mode={mode} curve={curve} share={null} />);
    expect(screen.queryByRole('button', { name: 'Share with another app' })).toBeNull();
  });
});
