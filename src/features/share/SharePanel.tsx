import { useState } from 'react';
import { Button, Panel } from '../../shared/ui';
import type { EquityPoint } from '../analytics/metrics';
import { currentPageUrl } from '../daily/challengeCode';
import type { GameMode } from '../play/modes';
import type { FinishedRun } from '../result/finishedRuns';
import { downloadText } from '../runs/SavedRunsPanel';
import { browserCopy, CopyField, type CopyText } from './CopyField';
import { shareText, summaryCardSvg } from './share';

export type NativeShare = ((data: { readonly text: string; readonly title: string }) => Promise<void>) | null;

/** The browser's own share sheet where there is one (most phones), else null and only Copy is offered. */
const browserShare = (): NativeShare =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? (data) => navigator.share(data) : null;

export interface SharePanelProps {
  readonly run: FinishedRun;
  readonly mode: GameMode;
  readonly curve: readonly EquityPoint[];
  readonly copy?: CopyText;
  readonly share?: NativeShare;
  readonly download?: (name: string, text: string, type?: string) => void;
}

/** Share a summary as text or an image, by copy or the device's share sheet; nothing is uploaded (TASK-6.5.4, 7.5). */
export function SharePanel({ run, mode, curve, copy = browserCopy, share = browserShare(), download = downloadText }: SharePanelProps) {
  const [includeSeed, setIncludeSeed] = useState(false);
  const [includeDetails, setIncludeDetails] = useState(false);
  const [includeSource, setIncludeSource] = useState(true);
  const [status, setStatus] = useState('');
  const options = { includeSeed, includeDetails, includeSource, pageUrl: currentPageUrl() };
  const text = shareText(run, mode, options);
  return (
    <Panel title="Share a summary">
      <p>
        Nothing is uploaded: copy the text, save the image or use your device's share menu, and share it where you like. By default it leaves out the seed and trade details. Results are self-reported:
        nobody can verify them, and there is no leaderboard or global ranking.
      </p>
      <fieldset className="share-options">
        <legend>Include</legend>
        <label><input type="checkbox" checked={includeSeed} onChange={(e) => setIncludeSeed(e.target.checked)} /> A challenge link with the seed, so others can play the same market</label>
        <label><input type="checkbox" checked={includeDetails} onChange={(e) => setIncludeDetails(e.target.checked)} /> End time, final position and fees</label>
        <label><input type="checkbox" checked={includeSource} onChange={(e) => setIncludeSource(e.target.checked)} /> A link to the project's source code</label>
      </fieldset>
      <CopyField label="Summary text" value={text} copy={copy} multiline />
      <p className="lab-inputs">
        {share !== null && (
          <Button
            variant="secondary"
            onClick={() => {
              share({ title: 'Market Maker Academy run', text }).then(
                () => setStatus('Shared.'),
                (e: unknown) => setStatus(e instanceof Error && e.name === 'AbortError' ? '' : 'Sharing did not work here; copy the text instead.'),
              );
            }}
          >
            Share with another app
          </Button>
        )}
        <Button variant="secondary" onClick={() => download(`mma-summary-${run.runId}.svg`, summaryCardSvg(run, mode, curve, options), 'image/svg+xml')}>Save summary image (SVG)</Button>{' '}
        <span role="status">{status}</span>
      </p>
    </Panel>
  );
}
