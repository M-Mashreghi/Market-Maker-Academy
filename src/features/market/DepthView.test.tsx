// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createGameAdapter, submitQuote } from '../../app/gameAdapter';
import { GAME_MODES } from '../play/modes';
import { startRunFromId } from '../play/runSetup';
import { depthOf, summarizeDepth } from './depth';
import { DepthView } from './DepthView';

afterEach(cleanup);

function runOf(mode: string) {
  const run = startRunFromId(`${mode}-00010f10ffab`);
  if ('error' in run) throw new Error(run.error);
  return createGameAdapter(run.api, run.state);
}

describe('DepthView', () => {
  it.each(GAME_MODES.map((m) => m.id))('%s: the table equals the engine snapshot at every checked time', (mode) => {
    const adapter = runOf(mode);
    submitQuote(adapter, { bid: 9_998, ask: 10_002, size: 2 }, 1);
    for (let t = 0; t <= 60_000; t += 5_000) {
      adapter.advanceTo(t);
      const view = adapter.getView();
      render(<DepthView view={view} />);
      for (const [caption, levels] of [[/^Asks/, view.asks], [/^Bids/, view.bids]] as const) {
        const rows = within(screen.getByRole('table', { name: caption })).getAllByRole('row').slice(1);
        if (levels.length === 0) expect(rows[0]).toHaveTextContent(/^No (buy|sell) orders$/);
        else expect(rows.map((r) => [parseInt(within(r).getByRole('rowheader').textContent, 10), Number(within(r).getAllByRole('cell')[0]?.textContent)])).toEqual(levels.map((l) => [l.priceTicks, l.quantity]));
      }
      cleanup();
    }
  });

  it('marks the best prices and the player share, and puts them in the summary', () => {
    const adapter = runOf('classic');
    submitQuote(adapter, { bid: 9_998, ask: 10_002, size: 2 }, 1);
    const depth = depthOf(adapter.getView());
    expect(depth.bids).toEqual([{ priceTicks: 9_998, quantity: 2, orderCount: 1, mine: 2, isBest: true, share: 1 }]);
    expect(summarizeDepth(depth)).toBe('Best bid 9998 ticks for 2 units, all yours. Best ask 10002 ticks for 2 units, all yours. The spread is 4 ticks.');
  });

  it('counts only the resting part of a partly filled order as the player share', () => {
    const adapter = runOf('classic');
    submitQuote(adapter, { bid: 9_998, ask: 10_002, size: 2 }, 1);
    adapter.advanceTo(40_000);
    const row = depthOf(adapter.getView()).asks.find((r) => r.priceTicks === 10_002);
    expect(row?.mine).toBe(1);
    render(<DepthView view={adapter.getView()} />);
    expect(screen.getByText('0:36: you sold 1 at 10002 ticks')).toBeInTheDocument();
    expect(screen.getByText('0:10: you bought 2 at 9998 ticks')).toBeInTheDocument();
  });

  it('is honest about an empty book', () => {
    render(<DepthView view={runOf('classic').getView()} />);
    expect(screen.getByText('No buy orders. No sell orders.')).toBeInTheDocument();
    expect(screen.getByText('None yet.')).toBeInTheDocument();
  });
});
