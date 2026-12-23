// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScenariosScreen } from './ScenariosScreen';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Scenarios screen', () => {
  it('lists every scenario and filters by difficulty, skill and length, with a reset when nothing matches', async () => {
    render(<ScenariosScreen />);
    expect(screen.getByText(/scenarios shown\.$/)).toHaveTextContent('10 of 10 scenarios shown.');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => t !== 'Community scenarios')).toEqual(['Classic (S01)', 'Tight or Wide? (S02)', 'Inventory Trap (S03)', 'Informed Traders (S04)', 'Breaking News (S05)', 'Liquidity Drought (S06)', 'Rival Market Maker (S07)', 'Latency Challenge (S08)', 'Volatility Storm (S09)', 'Multi-Regime Tournament (S10)']);
    await userEvent.selectOptions(screen.getByLabelText('Difficulty'), 'advanced');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => t !== 'Community scenarios')).toEqual(['Rival Market Maker (S07)', 'Latency Challenge (S08)', 'Volatility Storm (S09)', 'Multi-Regime Tournament (S10)']);
    await userEvent.selectOptions(screen.getByLabelText('Skill'), 'spread');
    expect(screen.getByText(/scenarios shown\.$/)).toHaveTextContent('0 of 10 scenarios shown.');
    await userEvent.click(screen.getByRole('button', { name: 'Show all scenarios' }));
    expect(screen.getByText(/scenarios shown\.$/)).toHaveTextContent('10 of 10 scenarios shown.');
    await userEvent.selectOptions(screen.getByLabelText('Session length'), 'short');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent).filter((t) => t !== 'Community scenarios')).toEqual(['Tight or Wide? (S02)', 'Volatility Storm (S09)']);
  });

  it('starts a new seeded run of the chosen scenario', async () => {
    const assign = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign } as Location);
    render(<ScenariosScreen randomBytes={() => new Uint8Array([0, 1, 15, 16, 255, 171])} />);
    await userEvent.click(screen.getByRole('button', { name: 'Play Informed Traders' }));
    expect(assign).toHaveBeenCalledWith('#/play/informed-00010f10ffab');
  });

  it('lists files that failed validation', () => {
    render(<ScenariosScreen registry={{ scenarios: [], problems: ['scenario-S05.json: $.title: expected 3 to 100 characters, found 1'] }} />);
    expect(screen.getByText(/failed validation/)).toHaveTextContent('scenario-S05.json: $.title: expected 3 to 100 characters, found 1');
  });
});

describe('suggested lessons (TASK-4.6.3)', () => {
  it('links each scenario to the lessons to study first', () => {
    render(<ScenariosScreen />);
    const card = screen.getByRole('article', { name: 'Multi-Regime Tournament (S10)' });
    expect(within(card).getByText('Advanced', { exact: false })).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'L24 Robustness Across Seeds' })).toHaveAttribute('href', '#/learn/L24');
    expect(within(card).getAllByRole('link').map((a) => a.textContent)).toEqual(['L17 Volatility Regimes', 'L20 Risk Aversion and the Reservation Price', 'L24 Robustness Across Seeds']);
  });
});
