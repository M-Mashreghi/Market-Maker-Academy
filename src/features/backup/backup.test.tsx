// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { playPolicy } from '../../app/referencePolicies';
import { createProgressStore } from '../../content/progress';
import { memoryBackend } from '../../storage/backend';
import { createHistoryStore } from '../history/historyStore';
import { findMode } from '../play/modes';
import { recordOfRun } from '../replay/replayRecord';
import { createRunStore } from '../runs/runStore';
import { historySummaryOf } from '../runs/savedRuns';
import { exportBackup, parseBackup } from './backup';
import { BackupPanel } from './BackupPanel';

afterEach(cleanup);
const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');
const played = playPolicy(mode, 'backup00001', { name: 'p', halfSpreadTicks: 3, size: 1, requoteEverySec: 10 });
const record = recordOfRun('classic-backup00001', 'classic', played.result);
const summary = historySummaryOf({ runId: record.runId, result: played.result, snapshot: played.snapshot, reveal: played.reveal }, mode, Date.UTC(2026, 11, 20));

async function stores() {
  const backend = memoryBackend();
  const progress = createProgressStore({ backend });
  const history = createHistoryStore({ backend });
  const runs = createRunStore({ backend });
  await Promise.all([progress.ready, history.ready, runs.ready]);
  return { progress, history, runs };
}

describe('backup and restore without an account (TASK-7.6.6)', () => {
  it('round-trips progress, history and saved runs through one file, labelled self-reported', async () => {
    const a = await stores();
    a.progress.markSeen('L01', 0, 3);
    a.progress.recordAttempt('Q001', true);
    a.history.add(summary);
    a.runs.save(record);
    const text = exportBackup(a.progress.snapshot(), a.history.list(), a.runs.list());
    expect(JSON.parse(text)).toMatchObject({ format: 'market-maker-academy-backup', formatVersion: '1.0', note: expect.stringMatching(/^Self-reported local data/) as unknown });
    const user = userEvent.setup();
    const b = await stores();
    render(<BackupPanel progress={b.progress} history={b.history} runs={b.runs} />);
    await user.upload(screen.getByLabelText(/Restore from a backup file/), new File([text], 'mma-backup.json'));
    expect(await screen.findByText(/This backup has progress in 1 lessons and 1 answered questions, 1 history entry and 1 saved run/)).toBeInTheDocument();
    expect(b.history.list()).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Yes, restore this backup' }));
    expect(await screen.findByText('Restored your learning progress, 1 history entry and 1 saved run.')).toBeInTheDocument();
    expect(b.progress.snapshot()).toEqual(a.progress.snapshot());
    expect(b.history.list()).toEqual(a.history.list());
    expect(b.runs.list()).toEqual(a.runs.list());
  });

  it('downloads a backup, and refuses damaged files without touching current data', async () => {
    const user = userEvent.setup();
    const s = await stores();
    s.progress.recordAttempt('Q002', false);
    const download = vi.fn();
    render(<BackupPanel progress={s.progress} history={s.history} runs={s.runs} download={download} />);
    await user.click(screen.getByRole('button', { name: 'Download a backup' }));
    expect(download).toHaveBeenCalledWith('mma-backup.json', expect.stringContaining('"Q002"'));
    const before = s.progress.snapshot();
    const good = exportBackup(before, [summary], [record]);
    const bad = [
      ['not json', /not valid JSON/],
      [JSON.stringify({ format: 'other' }), /not a Market Maker Academy backup/],
      [good.replace('"formatVersion": "1.0"', '"formatVersion": "2.0"'), /format version 2\.0/],
      [good.replace('"schemaVersion": 1,', '"schemaVersion": 7,'), /progress in this backup is damaged/],
      [good.replaceAll('"seed": "backup00001"', '"seed": "backup00002"'), /Saved runs: .*checksum/],
    ] as const;
    for (const [text, why] of bad) {
      const p = parseBackup(text);
      expect(p.ok ? 'ok' : p.problems.join(' ')).toMatch(why);
    }
    await user.upload(screen.getByLabelText(/Restore from a backup file/), new File([bad[4][0]], 'b.json'));
    expect(await screen.findByText(/The backup was not restored/)).toBeInTheDocument();
    expect(s.progress.snapshot()).toEqual(before);
    const damagedHistory = parseBackup(good.replace(`"pnlMinor": ${summary.pnlMinor}`, '"pnlMinor": 1.5'));
    expect(damagedHistory.ok && damagedHistory.backup.skippedHistory).toBe(1);
  });
});
