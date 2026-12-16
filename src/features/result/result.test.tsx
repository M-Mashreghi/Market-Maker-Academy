// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { MarketSample } from '../../app/adapter';
import { createGameAdapter, submitQuote } from '../../app/gameAdapter';
import { money } from '../account/account';
import { centerQuote } from '../desk/quote';
import { GAME_MODES, type GameMode } from '../play/modes';
import { PlayScreen } from '../play/PlayScreen';
import { RunScreen } from '../play/RunScreen';
import { startRunFromId } from '../play/runSetup';
import { debriefOf, doNothingPnl, maxDrawdown } from './debrief';
import { findFinishedRun, rememberFinishedRun } from './finishedRuns';
import { ResultScreen } from './ResultScreen';

afterEach(cleanup);
const classic = GAME_MODES[0] as GameMode;

function finish(runId: string, act: (a: ReturnType<typeof createGameAdapter>) => void, mode = classic) {
  const run = startRunFromId(runId);
  if ('error' in run) throw new Error(run.error);
  const adapter = createGameAdapter(run.api, run.state);
  act(adapter);
  if (adapter.getView().status !== 'finished') adapter.advanceTo(mode.scenario.durationVirtualSec * 1_000);
  return { result: adapter.finish(), snapshot: adapter.getSnapshot() };
}
const debrief = (r: ReturnType<typeof finish>, mode = classic) => debriefOf(r.snapshot, r.result, mode);

describe('debrief measures', () => {
  it('measures the largest fall from an earlier peak, not from the start', () => {
    const s = (cashMinor: number): MarketSample => ({ at: 0, bidTicks: null, askTicks: null, lastTradeTicks: null, othersTradeTicks: null, cashMinor, position: 0 });
    expect(maxDrawdown([s(100), s(150), s(120), s(160), s(90), s(200)], classic.scenario)).toBe(70);
    expect(maxDrawdown([s(1), s(2)], classic.scenario)).toBe(0);
  });

  it('counts two-sided time until one side fills, and filled quantity', () => {
    const d = debrief(finish('classic-00010f10ffab', (a) => submitQuote(a, { bid: 9_998, ask: 10_002, size: 2 }, 1)));
    // The bid fills completely at 10,623 ms; from then on only the ask is open.
    expect(d.stats.twoSidedMs).toBe(10_623);
    expect(d.stats).toMatchObject({ placed: 2, rejected: 0, quantityPlaced: 4 });
    expect(d.stats.quantityFilled).toBe(d.rows.reduce((n, r) => n + r.quantity, 0));
    expect(d.largestPosition).toBe(12);
  });

  it('compares with a real run of the same market without orders', () => {
    const idle = finish('classic-00010f10ffab', () => undefined);
    expect(doNothingPnl(classic, idle.result)).toBe(idle.result.valuation.pnlMinor);
    const early = finish('classic-00010f10ffab', (a) => {
      a.advanceTo(30_000);
      a.end();
    });
    expect(doNothingPnl(classic, early.result)).toBe(early.result.valuation.pnlMinor);
  });

  it('explains an empty result: no orders, only rejections, or prices nobody took', () => {
    expect(debrief(finish('classic-00010f10ffab', () => undefined)).lesson).toContain('because you placed no orders');
    expect(debrief(finish('classic-00010f10ffab', (a) => a.dispatch({ kind: 'place_limit', orderId: 'x', side: 'sell', priceTicks: 10_000, quantity: 900 } as never))).lesson).toContain('none of your 1 orders was accepted');
    const far = debrief(finish('classic-00010f10ffab', (a) => {
      submitQuote(a, { bid: 9_500, ask: 10_400, size: 1 }, 1);
      a.advanceTo(5_000);
      for (const o of a.getView().myOrders) a.dispatch({ kind: 'cancel', orderId: o.id });
    }));
    expect(far.rows).toEqual([]);
    expect(far.lesson).toMatch(/q1-(bid|ask) \(event [12]\), was \d+ ticks/);
  });

  it('does not present profit from absurd prices as skill', () => {
    const d = debrief(finish('classic-00010f10ffab', (a) => submitQuote(a, { bid: 5_000, ask: 15_000, size: 2 }, 1)));
    expect(d.rows.length).toBeGreaterThan(0);
    expect(d.lesson).toContain('a gap in this simulation, not as a good quote');
    const normal = debrief(finish('classic-00010f10ffab', (a) => submitQuote(a, { bid: 9_998, ask: 10_002, size: 2 }, 1)));
    expect(normal.lesson).not.toContain('gap in this simulation');
  });

  it('ties the main lesson to a real fill event and never claims to know who traded', () => {
    for (const mode of GAME_MODES) {
      for (let i = 0; i < 10; i += 1) {
        const r = finish(`${mode.id}-lesson000${i}`, (a) => submitQuote(a, { bid: 9_998, ask: 10_002, size: 2 }, 1), mode);
        const { lesson } = debrief(r, mode);
        expect(lesson).not.toMatch(/informed trader|fair value|definitely/i);
        const cited = /event (\d+), order/.exec(lesson);
        if (cited !== null) expect(r.snapshot.events[Number(cited[1])]?.type).toBe('fill');
      }
    }
  });
});

describe('result screen', () => {
  it('shows the engine result of the finished run', () => {
    const runId = 'classic-00010f10ffab';
    const r = finish(runId, (a) => submitQuote(a, { bid: 9_998, ask: 10_002, size: 2 }, 1));
    rememberFinishedRun({ runId, ...r });
    render(<ResultScreen runId={runId} />);
    const account = screen.getByRole('region', { name: 'Final account' });
    expect(account).toHaveTextContent(money(r.result.valuation.equityMinor));
    expect(account).toHaveTextContent(`${r.result.valuation.markTicks} ticks`);
    expect(within(screen.getByRole('table', { name: 'Your measures and what they mean' })).getAllByRole('row')).toHaveLength(7);
    expect(screen.getByRole('link', { name: 'Play the same market again' })).toHaveAttribute('href', `#/play/${runId}`);
    expect(screen.getByText(/not verified or ranked/)).toBeInTheDocument();
    expect(screen.getByText(r.result.finalResultDigest)).toBeInTheDocument();
  });

  it('is reached from the desk after ending a session, and restart gives the same fresh market', () => {
    const runId = 'classic-desk0001';
    render(<RunScreen runId={runId} />);
    const depth = () => screen.getByRole('region', { name: 'Market depth' }).textContent;
    fireEvent.click(screen.getByRole('button', { name: 'Play one round' }));
    const first = depth();
    fireEvent.click(screen.getByRole('button', { name: 'End session' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, end it now' }));
    expect(screen.getByRole('link', { name: 'See your debrief' })).toHaveAttribute('href', `#/result/${runId}`);
    expect(findFinishedRun(runId)?.result).toMatchObject({ endedAtMs: 10_000, fillCount: 0 });
    fireEvent.click(screen.getByRole('button', { name: 'Play the same market again' }));
    expect(screen.getByRole('region', { name: 'Session clock' })).toHaveTextContent('0:00 of 2:00');
    fireEvent.click(screen.getByRole('button', { name: 'Play one round' }));
    expect(depth()).toBe(first);
  });

  it('says what happened to a result that is gone, and offers the market again', () => {
    render(<ResultScreen runId="classic-nothere00" />);
    expect(screen.getByRole('status')).toHaveTextContent('kept only until you reload');
    expect(screen.getByRole('link', { name: 'Play this market from the start' })).toHaveAttribute('href', '#/play/classic-nothere00');
  });
});

describe('seed and tips', () => {
  it('starts the chosen mode with a typed seed and refuses a bad one', () => {
    window.location.hash = '';
    render(<PlayScreen />);
    const input = screen.getByLabelText('Seed');
    const start = screen.getByRole('button', { name: 'Start Classic with this seed', hidden: true });
    fireEvent.change(input, { target: { value: 'no!' } });
    fireEvent.click(start);
    expect(screen.getByText(/A seed is 8 to 32 letters or digits/)).toBeInTheDocument();
    expect(window.location.hash).toBe('');
    fireEvent.change(input, { target: { value: ' 3F9A0C2B7D1E ' } });
    fireEvent.click(start);
    expect(window.location.hash).toBe('#/play/classic-3f9a0c2b7d1e');
  });

  it('centers a quote on the market and keeps its spread', () => {
    expect(centerQuote({ bid: '9999', ask: '10003', size: '1' }, 9_984)).toEqual({ bid: '9982', ask: '9986', size: '1' });
    expect(centerQuote({ bid: 'x', ask: '10003', size: '1' }, 9_984)).toBeNull();
  });

  it('follows the player through the first steps and can be hidden and shown again', () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    const tips = () => screen.getByRole('region', { name: 'Tips for your first game' });
    expect(tips()).toHaveTextContent('Step 1 of 4');
    fireEvent.click(screen.getByRole('button', { name: 'Submit quote' }));
    expect(tips()).toHaveTextContent('Step 2 of 4');
    fireEvent.click(screen.getByRole('button', { name: 'Play one round' }));
    expect(tips()).toHaveTextContent('Step 3 of 4');
    fireEvent.click(screen.getByRole('button', { name: 'Play one round' }));
    expect(tips()).toHaveTextContent('Step 4 of 4');
    fireEvent.click(screen.getByRole('button', { name: 'Hide tips' }));
    expect(screen.queryByRole('region', { name: 'Tips for your first game' })).not.toBeInTheDocument();
    cleanup();
    render(<RunScreen runId="classic-00010f10ffab" />);
    fireEvent.click(screen.getByRole('button', { name: 'Show tips' }));
    expect(tips()).toBeInTheDocument();
  });
});

