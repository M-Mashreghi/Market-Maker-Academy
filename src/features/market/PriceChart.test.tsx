// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { MarketSample } from '../../app/adapter';
import { createGameAdapter, submitQuote } from '../../app/gameAdapter';
import { startRunFromId } from '../play/runSetup';
import { playerBought, PriceChart, summarizeHistory } from './PriceChart';
import { sampleAt } from './series';

afterEach(cleanup);

function played(until: number) {
  const run = startRunFromId('classic-00010f10ffab');
  if ('error' in run) throw new Error(run.error);
  const adapter = createGameAdapter(run.api, run.state);
  submitQuote(adapter, { bid: 9_998, ask: 10_002, size: 2 }, 1);
  adapter.advanceTo(until);
  return adapter.getSnapshot();
}
const chart = (s: ReturnType<typeof played>) => <PriceChart samples={s.samples} durationMs={120_000} initialTicks={10_000} myOrders={s.view.myOrders} myFills={s.view.myFills} />;

describe('PriceChart', () => {
  it('draws both lines, the open order and one marker per fill from engine data', () => {
    const s = played(60_000);
    const { container } = render(chart(s));
    expect(container.querySelector('.chart__line--bid')?.getAttribute('d')).toMatch(/^M/);
    expect(container.querySelector('.chart__line--ask')?.getAttribute('d')).toMatch(/^M/);
    expect(container.querySelectorAll('.chart__own')).toHaveLength(s.view.myOrders.length);
    expect(s.view.myFills.length).toBeGreaterThan(0);
    expect(container.querySelectorAll('.chart__fill')).toHaveLength(s.view.myFills.length);
    const net = s.view.myFills.reduce((n, f) => n + (playerBought(f) ? f.quantity : -f.quantity), 10);
    expect(net).toBe(s.view.portfolio.position);
  });

  it('reads any moment with the keyboard, as text', () => {
    const s = played(60_000);
    render(chart(s));
    const slider = screen.getByRole('slider', { name: 'Read the price history by time' });
    for (let i = 0; i < 20; i += 1) fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    const expected = sampleAt(s.samples, 40_000);
    expect(slider).toHaveAttribute('aria-valuenow', '40');
    expect(slider).toHaveAttribute('aria-valuetext', `0:40: best bid ${expected?.bidTicks}, best ask ${expected?.askTicks}`);
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(slider).toHaveAttribute('aria-valuenow', '0');
  });

  it('offers the same history as a table', () => {
    const s = played(60_000);
    render(chart(s));
    const rows = screen.getAllByRole('row', { hidden: true });
    expect(rows).toHaveLength(1 + 13);
    expect(rows[1]).toHaveTextContent(`1:00${s.view.bids[0]?.priceTicks ?? 'none'}${s.view.asks[0]?.priceTicks ?? 'none'}`);
  });

  it('says so when there is no two-sided market yet instead of inventing a price', () => {
    const empty: MarketSample = { at: 0, bidTicks: null, askTicks: null, lastTradeTicks: null, markTicks: 10_000, othersTradeTicks: null, cashMinor: 0, position: 0 };
    expect(summarizeHistory([empty], [])).toBe('No two-sided market yet, so there is no midpoint to plot. You have no fills yet.');
  });

  it('keeps the drawing small for a very long history', () => {
    const samples = Array.from({ length: 50_000 }, (_, i): MarketSample => ({ at: i * 2, bidTicks: 9_990 + (i % 9), askTicks: 10_000 + (i % 9), lastTradeTicks: null, markTicks: 10_000, othersTradeTicks: null, cashMinor: 0, position: 0 }));
    const { container } = render(<PriceChart samples={samples} durationMs={100_000} initialTicks={10_000} myOrders={[]} myFills={[]} />);
    expect(container.querySelector('.chart__line--bid')?.getAttribute('d')?.length).toBeLessThan(30_000);
  });
});
