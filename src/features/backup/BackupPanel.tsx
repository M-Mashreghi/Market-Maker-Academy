import { useState } from 'react';
import { appProgress, type ProgressStore } from '../../content/progress';
import { Button, Feedback } from '../../shared/ui';
import { appHistory, type HistoryStore } from '../history/historyStore';
import { appRuns, type RunStore } from '../runs/runStore';
import { downloadText } from '../runs/SavedRunsPanel';
import { restoreRun } from '../runs/savedRuns';
import { exportBackup, MAX_BACKUP_BYTES, parseBackup, type ParsedBackup } from './backup';

export interface BackupPanelProps {
  readonly progress?: ProgressStore;
  readonly history?: HistoryStore;
  readonly runs?: RunStore;
  readonly download?: (name: string, text: string) => void;
}

/** One-file backup and restore of everything kept in this browser: recovery without an account (TASK-7.6.6). */
export function BackupPanel({ progress = appProgress(), history = appHistory(), runs = appRuns(), download = downloadText }: BackupPanelProps) {
  const [pending, setPending] = useState<ParsedBackup | null>(null);
  const [problems, setProblems] = useState<readonly string[]>([]);
  const [notice, setNotice] = useState('');
  const read = async (file: File) => {
    setPending(null);
    setProblems([]);
    setNotice('');
    if (file.size > MAX_BACKUP_BYTES) {
      setProblems([`The file is larger than ${MAX_BACKUP_BYTES / (1024 * 1024)} MB, so it was not read.`]);
      return;
    }
    const parsed = parseBackup(await file.text());
    if (parsed.ok) setPending(parsed.backup);
    else setProblems(parsed.problems.slice(0, 10));
  };
  const apply = async (b: ParsedBackup) => {
    await progress.restore(b.progress);
    await history.replace(b.history);
    const refused: string[] = [];
    let saved = 0;
    for (const record of [...b.records].reverse()) {
      const r = restoreRun(record);
      if (r.ok) {
        runs.save(record);
        saved += 1;
      } else refused.push(`Run ${record.runId}: ${r.reason}`);
    }
    setPending(null);
    setProblems(refused);
    setNotice(`Restored your learning progress, ${b.history.length} history ${b.history.length === 1 ? 'entry' : 'entries'} and ${saved} saved ${saved === 1 ? 'run' : 'runs'}.`);
  };
  return (
    <section aria-labelledby="backup-heading">
      <h2 id="backup-heading">Back up or restore all your data</h2>
      <p>
        There is no account, so a backup file is how you keep your progress, run history and saved runs, move them to another browser, or get them back after clearing this site's data. The file stays
        on your device unless you move it.
      </p>
      <p className="lab-inputs">
        <Button variant="secondary" onClick={() => download('mma-backup.json', exportBackup(progress.snapshot(), history.list(), runs.list()))}>Download a backup</Button>
      </p>
      <p>
        <label htmlFor="restore-backup">Restore from a backup file (at most {MAX_BACKUP_BYTES / (1024 * 1024)} MB)</label>
        <br />
        <input
          id="restore-backup"
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            const input = e.target;
            if (file !== undefined) void read(file).finally(() => { input.value = ''; });
          }}
        />
      </p>
      {problems.length > 0 && (
        <Feedback tone="error">
          {pending === null && notice === '' ? 'The backup was not restored:' : 'Some saved runs were not restored:'}
          <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </Feedback>
      )}
      {pending !== null && (
        <div role="alertdialog" aria-labelledby="restore-q" className="reset-confirm">
          <p id="restore-q">
            This backup has progress in {Object.keys(pending.progress.lessons).length} lessons and {Object.keys(pending.progress.attempts).length} answered questions, {pending.history.length} history{' '}
            {pending.history.length === 1 ? 'entry' : 'entries'}
            {pending.skippedHistory > 0 ? ` (${pending.skippedHistory} damaged ones left out)` : ''} and {pending.records.length} saved {pending.records.length === 1 ? 'run' : 'runs'}. Restoring replaces your
            learning progress and run history in this browser and adds the saved runs after replaying each one. Its history is your own record; nothing in it is verified.
          </p>
          <p className="lab-inputs">
            <Button onClick={() => void apply(pending)}>Yes, restore this backup</Button>
            <Button variant="secondary" onClick={() => setPending(null)}>Cancel</Button>
          </p>
        </div>
      )}
      <div role="status">{notice}</div>
    </section>
  );
}
