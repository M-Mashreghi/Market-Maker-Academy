import { Panel } from '../../shared/ui';
import { DIFFICULTY_LABEL, sessionLength, type GameMode } from './modes';

/**
 * Details of the selected mode (TASK-2.2.3): difficulty, goal, estimated play
 * length and the full rules, shown before the player starts a run.
 */
export function ModeDetails({ mode }: { readonly mode: GameMode }) {
  return (
    <Panel title={`${mode.title}: rules`}>
      <dl className="mode-facts">
        <div>
          <dt>Difficulty</dt>
          <dd>{DIFFICULTY_LABEL[mode.difficulty]}</dd>
        </div>
        <div>
          <dt>Goal</dt>
          <dd>{mode.goal}</dd>
        </div>
        <div>
          <dt>Estimated play length</dt>
          <dd>
            About {mode.estimatedMinutes} minutes ({sessionLength(mode.scenario.durationVirtualSec)} of simulated market
            time)
          </dd>
        </div>
      </dl>
      <h3>Rules</h3>
      <ul className="mode-rules">
        {mode.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </Panel>
  );
}
