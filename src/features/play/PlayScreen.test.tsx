// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { PlayScreen } from './PlayScreen';

afterEach(cleanup);

describe('PlayScreen mode cards', () => {
  it('offers every mode as one labelled radio group with Classic selected', () => {
    render(<PlayScreen />);
    const group = screen.getByRole('group', { name: 'Choose a game mode' });
    const radios = screen.getAllByRole('radio');
    expect(group).toContainElement(radios[0] ?? null);
    expect(radios.map((r) => r.getAttribute('value'))).toEqual(['classic', 'tightwide', 'inventory', 'informed', 'news', 'drought', 'rival', 'latency', 'storm', 'tournament']);
    expect(screen.getByRole('radio', { name: /^Classic/ })).toBeChecked();
  });

  it('changes the selection with the arrow keys and with a click', async () => {
    const user = userEvent.setup();
    render(<PlayScreen />);
    await user.click(screen.getByRole('radio', { name: /^Classic/ }));
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: /^Tight or Wide\?/ })).toBeChecked();
    await user.click(screen.getByText('Volatility Storm'));
    expect(screen.getByRole('radio', { name: /^Volatility Storm/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Classic/ })).not.toBeChecked();
  });

  it('shows difficulty and play length on every card', () => {
    render(<PlayScreen />);
    expect(screen.getByRole('radio', { name: /^Classic.*Beginner · about 5 minutes/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Volatility Storm.*Advanced · about 6 minutes/ })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /^Informed Traders.*Intermediate · about 6 minutes/ })).toBeInTheDocument();
  });

  it('shows the goal, play length and rules of the selected mode', async () => {
    const user = userEvent.setup();
    render(<PlayScreen />);
    let details = screen.getByRole('region', { name: 'Classic: rules' });
    expect(details).toHaveTextContent('Difficulty');
    expect(details).toHaveTextContent('Beginner');
    expect(details).toHaveTextContent('Keep a two-sided quote');
    expect(details).toHaveTextContent('About 5 minutes (2 minutes of simulated market time)');
    expect(details).toHaveTextContent('short selling is not allowed');
    await user.click(screen.getByText('Volatility Storm'));
    details = screen.getByRole('region', { name: 'Volatility Storm: rules' });
    expect(details).toHaveTextContent('About 6 minutes (90 seconds of simulated market time)');
    expect(details).toHaveTextContent('short selling is allowed');
    expect(screen.queryByRole('region', { name: 'Classic: rules' })).toBeNull();
  });

  it('Start opens a run link for the selected mode with a fresh seed', async () => {
    const user = userEvent.setup();
    render(<PlayScreen randomBytes={() => Uint8Array.from([0xab, 0xcd, 0x01, 0x02, 0x03, 0x04])} />);
    await user.click(screen.getByText('Informed Traders'));
    await user.click(screen.getByRole('button', { name: 'Start Informed Traders' }));
    expect(window.location.hash).toBe('#/play/informed-abcd01020304');
    window.location.hash = '';
  });
});
