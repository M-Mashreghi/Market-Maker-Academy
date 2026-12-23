import { useRef, useState, useSyncExternalStore } from 'react';
import { hrefFor } from '../../app/routes';
import type { StorageState } from '../../content/progress';
import { Button, Feedback } from '../../shared/ui';
import { clockText } from '../market/series';
import { parseRunId } from '../play/runSetup';
import { exportBundle, exportRun, fileNameOf, MAX_IMPORT_BYTES, parseRunImport } from './runFile';
import { appRuns, MAX_SAVED_RUNS, type RunStore } from './runStore';
import { restoreRun } from './savedRuns';

const STORAGE_TEXT: Readonly<Record<StorageState, string>> = {
  loading: 'Loading saved runs from this browser.',
  saved: `Your last ${MAX_SAVED_RUNS} finished runs are saved in this browser (IndexedDB). They are never uploaded: there is no server.`,
  memory: 'This browser does not allow saving (or its storage is full), so runs are kept only until this tab closes. Download a run to keep it.',
  unreadable: 'Saved runs in this browser could not be read: they are damaged or from a newer version. They were left untouched; "Delete all saved runs" removes them.',
};

/** Save a text file on this device; nothing leaves the browser. */
export function downloadText(name: string, text: string, type = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export interface SavedRunsPanelProps {
  readonly store?: RunStore;
  readonly download?: (name: string, text: string) => void;
}

/** Saved runs, file import and export, and delete-all (TASK-6.6.2 to 6.6.4). */
export function SavedRunsPanel({ store = appRuns(), download = downloadText }: SavedRunsPanelProps) {
  useSyncExternalStore(store.subscribe, store.version);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState('');
  const [problems, setProblems] = useState<readonly string[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const records = store.list();
  const state = store.storage();

  const importFile = async (file: File) => {
    setNotice('');
    setProblems([]);
    if (file.size > MAX_IMPORT_BYTES) {
      setProblems([`The file is larger than ${MAX_IMPORT_BYTES / (1024 * 1024)} MB, so it was not read.`]);
      return;
    }
    const parsed = parseRunImport(await file.text());
    if (!parsed.ok) {
      setProblems(parsed.problems.slice(0, 10).concat(parsed.problems.length > 10 ? [`and ${parsed.problems.length - 10} more problems.`] : []));
      return;
    }
    const refused: string[] = [];
    const added: string[] = [];
    const notes = new Set<string>();
    for (const run of parsed.runs) {
      const restored = restoreRun(run.record);
      if (!restored.ok) refused.push(`Run ${run.record.runId}: ${restored.reason}`);
      else {
        store.save(run.record);
        added.push(run.record.runId);
        if (run.migrated !== null) notes.add(run.migrated);
      }
    }
    setProblems(refused);
    if (added.length > 0) setNotice(`Imported ${added.length} ${added.length === 1 ? 'run' : 'runs'} after replaying ${added.length === 1 ? 'it' : 'them'}: every digest matched. ${[...notes].join(' ')}`.trim());
  };

  const clearAll = async () => {
    await store.clear();
    setConfirming(false);
    setNotice('All saved runs were deleted from this browser.');
  };

  return (
    <section aria-labelledby="saved-runs">
      <h2 id="saved-runs">Saved runs</h2>
      <Feedback tone={state === 'saved' || state === 'loading' ? 'info' : 'warning'}>{STORAGE_TEXT[state]}</Feedback>
      {store.skipped() > 0 && <Feedback tone="warning">{store.skipped()} saved {store.skipped() === 1 ? 'run was' : 'runs were'} damaged and skipped.</Feedback>}
      {records.length === 0 ? (
        <p>No saved runs yet. Finish a run, or import a run file, and it appears here.</p>
      ) : (
        <div className="table-scroll table-scroll--full" tabIndex={0} role="region" aria-label="Saved runs table">
          <table>
            <caption>Saved runs, newest first. A run file holds the seed and your actions only; opening it replays them.</caption>
            <thead>
              <tr><th scope="col">Run</th><th scope="col">Scenario</th><th scope="col">Engine</th><th scope="col">Length</th><th scope="col">Actions</th><th scope="col">Open or keep</th></tr>
            </thead>
            <tbody>
              {records.map((r) => {
                const parsed = parseRunId(r.runId);
                return (
                  <tr key={r.runId}>
                    <th scope="row">{parsed.ok ? parsed.mode.title : r.modeId}, seed {r.seed}</th>
                    <td>{r.scenarioId} v{r.scenarioVersion}</td>
                    <td>{r.engineVersion}</td>
                    <td>{clockText(r.endedAtMs)}</td>
                    <td>{r.actionLog.length}</td>
                    <td className="saved-run-actions">
                      <a href={hrefFor('result', { runId: r.runId })}>Debrief</a>{' '}
                      <a href={hrefFor('replay', { runId: r.runId })}>Replay</a>{' '}
                      <Button variant="secondary" onClick={() => download(fileNameOf(r), exportRun(r))} aria-label={`Download run ${r.runId}`}>Download</Button>{' '}
                      <Button variant="secondary" onClick={() => { store.remove(r.runId); setNotice(`Deleted run ${r.runId} from this browser.`); }} aria-label={`Delete run ${r.runId}`}>Delete</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p>
        <label htmlFor="import-run">Import a run file (JSON, at most {MAX_IMPORT_BYTES / (1024 * 1024)} MB)</label>
        <br />
        <input
          id="import-run"
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file !== undefined) void importFile(file).finally(() => { if (fileInput.current !== null) fileInput.current.value = ''; });
          }}
        />
      </p>
      <p className="muted">Imported files are read in this browser only. They are checked for size, format, checksum and every field, then replayed; a run is kept only if the replay reproduces every recorded digest.</p>
      {problems.length > 0 && (
        <Feedback tone="error">
          The file was not imported:
          <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </Feedback>
      )}
      <p className="lab-inputs">
        <Button variant="secondary" disabled={records.length === 0} onClick={() => download('mma-saved-runs.json', exportBundle(records))}>Download all saved runs</Button>
        {!confirming && (
          <Button variant="secondary" disabled={records.length === 0 && state !== 'unreadable'} onClick={() => setConfirming(true)}>Delete all saved runs</Button>
        )}
      </p>
      {confirming && (
        <div role="alertdialog" aria-labelledby="clear-runs-q" className="reset-confirm">
          <p id="clear-runs-q">Delete every saved run from this browser? Download them first if you want to keep them. This cannot be undone.</p>
          <p className="lab-inputs">
            <Button onClick={() => void clearAll()}>Yes, delete all saved runs</Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>Cancel</Button>
          </p>
        </div>
      )}
      <div role="status">{notice}</div>
    </section>
  );
}
