import { CommunityPanel } from '../community/CommunityPanel';
import { useState } from 'react';
import { hrefFor } from '../../app/routes';
import type { ScenarioRegistry } from '../../content/scenarioRegistry';
import { SHIPPED_SCENARIOS } from '../../content/scenarioRegistry';
import { SHIPPED_ACADEMY } from '../../content/content';
import { skillLabel } from '../../content/learning';
import type { Difficulty } from '../../core/types';
import { Button, Feedback } from '../../shared/ui';
import { DIFFICULTY_LABEL, GAME_MODES, sessionLength, type GameMode } from '../play/modes';
import { newSeed, runIdFor } from '../play/runSetup';

const lessonTitle = (id: string) => (SHIPPED_ACADEMY.ok ? (SHIPPED_ACADEMY.value.lessons.find((l) => l.id === id)?.title ?? '') : '');
const browserRandomBytes = (length: number) => crypto.getRandomValues(new Uint8Array(length));
type LengthFilter = 'any' | 'short' | 'long';
const LENGTHS: Readonly<Record<LengthFilter, string>> = { any: 'Any length', short: 'Up to 90 seconds', long: 'Longer than 90 seconds' };

export interface ScenariosScreenProps {
  readonly modes?: readonly GameMode[];
  readonly registry?: ScenarioRegistry;
  readonly randomBytes?: (length: number) => Uint8Array;
}

/** Every playable scenario with filters (TASK-4.1.3). */
export function ScenariosScreen({ modes = GAME_MODES, registry = SHIPPED_SCENARIOS, randomBytes = browserRandomBytes }: ScenariosScreenProps) {
  const [difficulty, setDifficulty] = useState<Difficulty | 'any'>('any');
  const [skill, setSkill] = useState('any');
  const [length, setLength] = useState<LengthFilter>('any');
  const skills = [...new Set(modes.flatMap((m) => m.skillTags))].sort((a, b) => a.localeCompare(b, 'en'));
  const shown = modes.filter(
    (m) =>
      (difficulty === 'any' || m.difficulty === difficulty) &&
      (skill === 'any' || m.skillTags.includes(skill)) &&
      (length === 'any' || (length === 'short') === m.scenario.durationVirtualSec <= 90),
  );
  const play = (mode: GameMode) => {
    window.location.assign(hrefFor('play-run', { runId: runIdFor(mode.id, newSeed(randomBytes)) }));
  };
  const reset = () => {
    setDifficulty('any');
    setSkill('any');
    setLength('any');
  };
  return (
    <>
      <p>Each scenario is a market with its own traders, limits and events. A new seed gives a new market of the same kind; the same seed always replays the same market.</p>
      {registry.problems.length > 0 && (
        <Feedback tone="error">
          Some scenario files of this version failed validation and are not offered:
          <ul>
            {registry.problems.slice(0, 20).map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Feedback>
      )}
      <fieldset className="scenario-filters lab-inputs">
        <legend>Filter scenarios</legend>
        <label>
          Difficulty{' '}
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty | 'any')}>
            <option value="any">Any difficulty</option>
            {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => (
              <option key={d} value={d}>
                {DIFFICULTY_LABEL[d]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Skill{' '}
          <select value={skill} onChange={(e) => setSkill(e.target.value)}>
            <option value="any">Any skill</option>
            {skills.map((s) => (
              <option key={s} value={s}>
                {skillLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Session length{' '}
          <select value={length} onChange={(e) => setLength(e.target.value as LengthFilter)}>
            {(Object.keys(LENGTHS) as LengthFilter[]).map((l) => (
              <option key={l} value={l}>
                {LENGTHS[l]}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <p role="status">
        {shown.length} of {modes.length} scenarios shown.
      </p>
      {shown.length === 0 ? (
        <Feedback tone="info">
          No scenario matches these filters. <Button variant="secondary" onClick={reset}>Show all scenarios</Button>
        </Feedback>
      ) : (
        <ul className="scenario-list">
          {shown.map((m) => (
            <li key={m.id}>
              <article aria-labelledby={`scenario-${m.scenario.id}`}>
                <h2 id={`scenario-${m.scenario.id}`}>
                  {m.title} <span className="muted">({m.scenario.id})</span>
                </h2>
                <p>{m.summary}</p>
                <p className="muted">
                  {DIFFICULTY_LABEL[m.difficulty]} · {sessionLength(m.scenario.durationVirtualSec)} of simulated time · about {m.estimatedMinutes} minutes to play · skills:{' '}
                  {m.skillTags.map(skillLabel).join(', ')}
                </p>
                <p>
                  <strong>Goal:</strong> {m.goal}
                </p>
                {m.prerequisiteLessons.length > 0 && (
                  <p>
                    <strong>Study first:</strong>{' '}
                    {m.prerequisiteLessons.map((id, i) => (
                      <span key={id}>
                        {i > 0 && ', '}
                        <a href={hrefFor('lesson', { lessonId: id })}>
                          {id} {lessonTitle(id)}
                        </a>
                      </span>
                    ))}
                  </p>
                )}
                <details>
                  <summary>Rules and objectives</summary>
                  <ul>
                    {m.rules.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                  <p>Objectives:</p>
                  <ul>
                    {m.objectives.map((o) => (
                      <li key={o}>{o}</li>
                    ))}
                  </ul>
                </details>
                <Button onClick={() => play(m)}>Play {m.title}</Button>
              </article>
            </li>
          ))}
        </ul>
      )}
      <CommunityPanel randomBytes={randomBytes} />
    </>
  );
}
