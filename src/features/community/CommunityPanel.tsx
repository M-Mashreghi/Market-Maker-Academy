import { useState } from 'react';
import { hrefFor } from '../../app/routes';
import { Button, Feedback, Panel } from '../../shared/ui';
import { registerCommunityMode } from '../play/modes';
import { newSeed, runIdFor } from '../play/runSetup';
import { downloadText } from '../runs/SavedRunsPanel';
import template from '../../../content/templates/community-scenario.json';
import { MAX_SCENARIO_BYTES, parseScenarioImport, reviewFacts, type ScenarioImport } from './scenarioImport';

const browserRandomBytes = (n: number) => crypto.getRandomValues(new Uint8Array(n));

export interface CommunityPanelProps {
  readonly randomBytes?: (n: number) => Uint8Array;
  readonly download?: (name: string, text: string) => void;
  readonly go?: (href: string) => void;
}

/** Import a scenario file, review it, and only then play it (TASK-7.4). */
export function CommunityPanel({ randomBytes = browserRandomBytes, download = downloadText, go = (h) => window.location.assign(h) }: CommunityPanelProps) {
  const [pending, setPending] = useState<Extract<ScenarioImport, { ok: true }> | null>(null);
  const [problems, setProblems] = useState<readonly string[]>([]);
  const read = async (file: File) => {
    setPending(null);
    setProblems([]);
    if (file.size > MAX_SCENARIO_BYTES) {
      setProblems([`The file is larger than ${MAX_SCENARIO_BYTES / 1024} KB, so it was not read.`]);
      return;
    }
    const parsed = parseScenarioImport(await file.text());
    if (parsed.ok) setPending(parsed);
    else setProblems(parsed.problems);
  };
  return (
    <Panel title="Community scenarios">
      <p>
        Try a scenario file written by someone else, or write your own from the template. A file is data only: it cannot run code, open links or send anything anywhere. Imported scenarios stay in this tab
        until you reload, and their runs are not saved or counted toward bests.
      </p>
      <p>
        <label htmlFor="import-scenario">Scenario file (JSON, at most {MAX_SCENARIO_BYTES / 1024} KB)</label>
        <br />
        <input
          id="import-scenario"
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            const input = e.target;
            if (file !== undefined) void read(file).finally(() => { input.value = ''; });
          }}
        />
      </p>
      <p>
        <Button variant="secondary" onClick={() => download('community-scenario-template.json', `${JSON.stringify(template, null, 2)}\n`)}>Download the scenario template</Button>
      </p>
      {problems.length > 0 && (
        <Feedback tone="error">
          This scenario was not accepted:
          <ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </Feedback>
      )}
      {pending !== null && (
        <section className="review" aria-labelledby="review-heading">
          <h3 id="review-heading">Review before playing: {pending.scenario.title}</h3>
          <Feedback tone="warning">This scenario was written by someone else and has not been reviewed by the project. Its text is shown as plain text; check that it is what you expected.</Feedback>
          <p>{pending.scenario.summary}</p>
          <p>Goal: {pending.scenario.goal}</p>
          <ul>{reviewFacts(pending.scenario).map((f) => <li key={f}>{f}</li>)}</ul>
          <p className="lab-inputs">
            <Button
              onClick={() => {
                registerCommunityMode(pending.mode);
                go(hrefFor('play-run', { runId: runIdFor(pending.mode.id, newSeed(randomBytes)) }));
              }}
            >
              Play this scenario
            </Button>
            <Button variant="secondary" onClick={() => setPending(null)}>Discard</Button>
          </p>
        </section>
      )}
    </Panel>
  );
}
