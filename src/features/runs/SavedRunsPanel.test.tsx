// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { playPolicy } from '../../app/referencePolicies';
import { memoryBackend } from '../../storage/backend';
import { findMode } from '../play/modes';
import { recordOfRun } from '../replay/replayRecord';
import { exportRun } from './runFile';
import { createRunStore } from './runStore';
import { SavedRunsPanel } from './SavedRunsPanel';

afterEach(cleanup);
const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');
const played = playPolicy(mode, 'panelrun0001', { name: 'p', halfSpreadTicks: 3, size: 1, requoteEverySec: 10 });
const record = recordOfRun('classic-panelrun0001', 'classic', played.result);
const fileOf = (text: string, name = 'run.json') => new File([text], name, { type: 'application/json' });

describe('saved runs panel (TASK-6.6)', () => {
  it('imports a valid file after replaying it, lists it with links, and downloads it unchanged', async () => {
    const user = userEvent.setup();
    const store = createRunStore({ backend: memoryBackend() });
    await store.ready;
    const download = vi.fn();
    render(<SavedRunsPanel store={store} download={download} />);
    expect(screen.getByText(/No saved runs yet/)).toBeInTheDocument();
    expect(screen.getByText(/runs are kept only until this tab closes/)).toBeInTheDocument();
    await user.upload(screen.getByLabelText(/Import a run file/), fileOf(exportRun(record)));
    expect(await screen.findByText(/Imported 1 run after replaying it: every digest matched\./)).toBeInTheDocument();
    const row = screen.getByRole('rowheader', { name: `${mode.title}, seed panelrun0001` }).closest('tr');
    if (row === null) throw new Error('row');
    expect(within(row).getByRole('link', { name: 'Debrief' })).toHaveAttribute('href', '#/result/classic-panelrun0001');
    expect(within(row).getByRole('link', { name: 'Replay' })).toHaveAttribute('href', '#/replay/classic-panelrun0001');
    await user.click(within(row).getByRole('button', { name: 'Download run classic-panelrun0001' }));
    expect(download).toHaveBeenCalledWith('mma-run-classic-panelrun0001.json', exportRun(record));
    await user.click(screen.getByRole('button', { name: 'Download all saved runs' }));
    expect(download).toHaveBeenLastCalledWith('mma-saved-runs.json', expect.stringContaining('"format": "market-maker-academy-runs"'));
  });

  it('refuses corrupt, tampered, non-reproducing and oversize files and saves nothing', async () => {
    const user = userEvent.setup();
    const store = createRunStore({ backend: memoryBackend() });
    await store.ready;
    render(<SavedRunsPanel store={store} />);
    const input = screen.getByLabelText(/Import a run file/);
    await user.upload(input, fileOf('not json'));
    expect(await screen.findByText('The file is not valid JSON.')).toBeInTheDocument();
    await user.upload(input, fileOf(exportRun(record).replace('"panelrun0001"', '"panelrun0002"')));
    expect(await screen.findByText(/checksum does not match/)).toBeInTheDocument();
    await user.upload(input, fileOf(exportRun({ ...record, finalEventDigest: '0'.repeat(64) })));
    expect(await screen.findByText(/Run classic-panelrun0001: Re-simulating the recorded actions gives a different result/)).toBeInTheDocument();
    const big = fileOf('x');
    Object.defineProperty(big, 'size', { value: 5 * 1024 * 1024 });
    await user.upload(input, big);
    expect(await screen.findByText(/larger than 4 MB, so it was not read/)).toBeInTheDocument();
    expect(store.list()).toEqual([]);
  });

  it('deletes every saved run only after confirmation', async () => {
    const user = userEvent.setup();
    const store = createRunStore({ backend: memoryBackend() });
    await store.ready;
    store.save(record);
    render(<SavedRunsPanel store={store} />);
    await user.click(screen.getByRole('button', { name: 'Delete all saved runs' }));
    const dialog = screen.getByRole('alertdialog', { name: /Delete every saved run/ });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(store.list()).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Delete all saved runs' }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete all saved runs' }));
    expect(await screen.findByText('All saved runs were deleted from this browser.')).toBeInTheDocument();
    expect(store.list()).toEqual([]);
    expect(screen.getByText(/No saved runs yet/)).toBeInTheDocument();
  });
});
