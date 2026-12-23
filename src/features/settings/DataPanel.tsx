import { useState } from 'react';
import { hrefFor } from '../../app/routes';
import { Button, Feedback, Panel } from '../../shared/ui';
import { eraseAllLocalData, type EraseReport } from '../../storage/eraseAll';

/** What the app keeps, that nothing leaves the device, and how to delete it all (TASK-8.6.2, 8.6.5). */
export function DataPanel({ erase = eraseAllLocalData, reload = () => window.location.reload() }: { readonly erase?: () => Promise<EraseReport>; readonly reload?: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [state, setState] = useState<'idle' | 'working' | 'failed'>('idle');
  const run = async () => {
    setState('working');
    const report = await erase().catch(() => null);
    if (report === null || report.database === 'failed') {
      setState('failed');
      return;
    }
    reload();
  };
  return (
    <Panel title="Your data in this browser">
      <p>
        There is no account, no sign-in, no tracking and no analytics. The app never sends your progress, runs or settings anywhere: it has no server to send them to.
        Everything below is kept only in this browser, on this device.
      </p>
      <ul>
        <li>Learning progress: lessons read, answers, quiz and exam scores, skills.</li>
        <li>Your last 20 finished runs, so you can replay them.</li>
        <li>Run history, personal bests, achievements and your daily streak.</li>
        <li>These settings.</li>
        <li>An offline copy of the app itself, so it opens without a connection.</li>
      </ul>
      <p>
        To keep a copy, download a backup on <a href={hrefFor('stats')}>My progress</a> first. You can also delete parts there: reset progress, or delete all saved runs.
      </p>
      {!confirming && (
        <p>
          <Button variant="secondary" onClick={() => setConfirming(true)}>Delete all data in this browser</Button>
        </p>
      )}
      {confirming && (
        <div role="alertdialog" aria-labelledby="erase-all-q" className="reset-confirm">
          <p id="erase-all-q">
            Delete your progress, saved runs, history, settings and the offline copy from this browser? The page reloads as a fresh start. This cannot be undone.
          </p>
          <p className="lab-inputs">
            <Button disabled={state === 'working'} onClick={() => void run()}>Yes, delete everything</Button>
            <Button variant="secondary" disabled={state === 'working'} onClick={() => { setConfirming(false); setState('idle'); }}>Cancel</Button>
          </p>
        </div>
      )}
      <div role="status">{state === 'working' ? 'Deleting…' : ''}</div>
      {state === 'failed' && (
        <Feedback tone="error">
          The browser did not delete the saved data. Close other tabs of this app and try again, or clear this site&apos;s data in your browser&apos;s settings (see the steps below).
        </Feedback>
      )}
      <details>
        <summary>Delete the data from your browser&apos;s own settings instead</summary>
        <p>
          Every browser can remove one site&apos;s data. Look for site settings or &ldquo;Cookies and site data&rdquo; in your browser&apos;s privacy settings, find this site&apos;s address and remove its stored data. In a private window, everything is removed when the window closes.
        </p>
      </details>
    </Panel>
  );
}
