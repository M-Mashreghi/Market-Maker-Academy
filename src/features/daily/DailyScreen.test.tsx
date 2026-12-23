// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { memoryBackend } from '../../storage/backend';
import { createHistoryStore, type RunSummary } from '../history/historyStore';
import { DailyScreen } from './DailyScreen';

afterEach(cleanup);
const NOW = Date.UTC(2026, 11, 24, 21, 15);

describe('daily screen (TASK-7.1)', () => {
  it("offers today's UTC challenge with time left, and any past day", async () => {
    const history = createHistoryStore({ backend: memoryBackend() });
    await history.ready;
    render(<DailyScreen nowMs={NOW} history={history} />);
    const today = screen.getByRole('region', { name: 'Today: 2026-12-24 (UTC)' });
    expect(within(today).getByText(/2 h 45 min left by this device's clock/)).toBeInTheDocument();
    expect(within(today).getByRole('link', { name: "Play today's challenge" })).toHaveAttribute('href', '#/play/inventory-d202612244548d4');
    expect(within(today).getByText('You have not finished this challenge in this browser.')).toBeInTheDocument();
    const past = screen.getByRole('region', { name: 'Past challenges' });
    const day = within(past).getByLabelText('Day (UTC)');
    expect(day).toHaveValue('2026-12-23');
    expect(day).toHaveAttribute('max', '2026-12-23');
    expect(within(past).getByRole('link', { name: 'Play the 2026-12-23 challenge' })).toHaveAttribute('href', '#/play/tournament-d202612238d008d');
    fireEvent.change(day, { target: { value: '2026-12-25' } });
    expect(within(past).getByText(/future days are not open yet/)).toBeInTheDocument();
    expect(screen.getByText(/self-reported and unverified, and there is no leaderboard/)).toBeInTheDocument();
  });

  it('lists finished daily challenges, kept after the day has passed', async () => {
    const history = createHistoryStore({ backend: memoryBackend() });
    await history.ready;
    const base: RunSummary = { runId: 'tournament-d202612238d008d', modeId: 'tournament', scenarioId: 'S10', scenarioVersion: 1, engineVersion: '0.3.0', seed: 'd202612238d008d', pnlMinor: 1_250, fillCount: 4, feesMinor: 0, endedAtMs: 180_000, maxAbsChange: 2, rejections: 0, finishedDay: '2026-12-23', dailyDay: '2026-12-23', finalResultDigest: 'a'.repeat(64) };
    history.add(base);
    history.add({ ...base, pnlMinor: -300 });
    history.add({ ...base, runId: 'classic-00010f10ffab', seed: '00010f10ffab', dailyDay: null });
    render(<DailyScreen nowMs={NOW} history={history} />);
    const table = screen.getByRole('table', { name: /Daily challenges you finished/ });
    const row = within(table).getByRole('rowheader', { name: '2026-12-23' }).closest('tr');
    if (row === null) throw new Error('row');
    expect(row).toHaveTextContent('Multi-Regime Tournament');
    expect(row).toHaveTextContent('2');
    expect(within(row).getByRole('link', { name: 'Play again' })).toHaveAttribute('href', '#/play/tournament-d202612238d008d');
    expect(within(table).getAllByRole('row')).toHaveLength(2);
    expect(screen.getByText(/Your best here: \+.*from 2 attempts\./)).toBeInTheDocument();
  });
});
