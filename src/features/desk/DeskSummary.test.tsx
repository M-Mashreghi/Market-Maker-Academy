// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { createGameAdapter, submitQuote } from '../../app/gameAdapter';
import type { PriceTicks, PublicRunView } from '../../core/types';
import { findMode } from '../play/modes';
import { startRunFromId } from '../play/runSetup';
import { DeskPanels } from '../play/RunScreen';
import { DESK_SECTIONS, DeskSummary } from './DeskSummary';

afterEach(cleanup);
function newAdapter() {
  const run = startRunFromId('classic-00010f10ffab');
  if ('error' in run) throw new Error(run.error);
  return createGameAdapter(run.api, run.state);
}
const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');

function Harness({ view }: { readonly view: PublicRunView }) {
  const root = useRef<HTMLDivElement>(null);
  return (
    <div ref={root}>
      <DeskSummary view={view} scenario={mode!.scenario} root={root} />
    </div>
  );
}

describe('phone desk summary (TASK-8.2.2, 8.2.4)', () => {
  it('states position, profit or loss with a sign and a word, and risk warnings', () => {
    const adapter = newAdapter();
    render(<Harness view={adapter.getView()} />);
    expect(screen.getByText('Position 10 units')).toBeInTheDocument();
    expect(screen.getByText('Profit or loss $0.00 (even)')).toBeInTheDocument();
    expect(screen.getByText('No risk warnings')).toBeInTheDocument();
    cleanup();
    const view = adapter.getView();
    const gain = { ...view, markTicks: (view.markTicks + 5) as PriceTicks };
    render(<Harness view={gain} />);
    // Ten units marked 5 ticks higher: +$0.50, written as a gain in words, not only in green.
    expect(screen.getByText('Profit or loss +$0.50 (gain)')).toHaveClass('desk-summary__pnl--gain');
    cleanup();
    render(<Harness view={{ ...view, markTicks: (view.markTicks - 3) as PriceTicks }} />);
    expect(screen.getByText('Profit or loss -$0.30 (loss)')).toHaveClass('desk-summary__pnl--loss');
  });

  it('jumps keyboard focus to each desk panel by its heading', async () => {
    const user = userEvent.setup();
    const adapter = newAdapter();
    submitQuote(adapter, { bid: 9_998, ask: 10_002, size: 1 }, 1);
    render(<DeskPanels adapter={adapter} mode={mode} request={null} />);
    const nav = screen.getByRole('navigation', { name: 'Desk sections' });
    for (const title of DESK_SECTIONS) {
      await user.click(within(nav).getByRole('button', { name: title }));
      expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: title }));
    }
  });
});
