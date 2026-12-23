// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { memoryBackend } from '../../storage/backend';
import { dailyChallenge } from '../daily/daily';
import { HistoryPanel } from './HistoryPanel';
import { createHistoryStore, type RunSummary } from './historyStore';

afterEach(cleanup);

const dailyRun = (day: string, pnlMinor: number, endedEarly = false): RunSummary => {
  const c = dailyChallenge(day);
  if (!c.ok) throw new Error(c.message);
  return {
    runId: c.challenge.runId, modeId: c.challenge.mode.id, scenarioId: c.challenge.mode.scenario.id, scenarioVersion: c.challenge.mode.scenario.version, engineVersion: '0.3.0', seed: c.challenge.seed,
    pnlMinor, fillCount: 4, feesMinor: 0, endedAtMs: c.challenge.mode.scenario.durationVirtualSec * 1_000 - (endedEarly ? 1_000 : 0), maxAbsChange: 2, rejections: 0,
    finishedDay: day, dailyDay: day, finalResultDigest: 'b'.repeat(64),
  };
};

describe('history panel (TASK-7.3)', () => {
  it('shows bests, streak and achievements labelled local-only, and resets them after confirmation', async () => {
    const user = userEvent.setup();
    const history = createHistoryStore({ backend: memoryBackend() });
    await history.ready;
    history.add(dailyRun('2026-12-22', 500));
    history.add(dailyRun('2026-12-23', -200));
    history.add(dailyRun('2026-12-24', 900, true));
    render(<HistoryPanel history={history} nowMs={Date.UTC(2026, 11, 24, 9)} />);
    expect(screen.getByText(/Local only: these come from runs finished in this browser and are not verified by any server/)).toBeInTheDocument();
    expect(screen.getByText(/3 finished runs in this browser; 1 ended early and do not count/)).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(3);
    expect(screen.getByText(/2 days in a row \(longest 2\)\./)).toBeInTheDocument();
    const list = screen.getByRole('list', { name: '' });
    expect(within(list).getByText('Daily player').closest('li')).toHaveTextContent('earned 2026-12-22');
    expect(within(list).getByText('Three days running').closest('li')).toHaveTextContent('not yet');
    await user.click(screen.getByRole('button', { name: 'Delete run history' }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete my run history' }));
    expect(await screen.findByText(/were deleted from this browser/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText(/No daily challenge finished yet/)).toBeInTheDocument();
    expect(within(list).queryByText(/earned/)).toBeNull();
  });
});
