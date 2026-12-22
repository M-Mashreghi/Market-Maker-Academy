/**
 * The scenario registry (TASK-4.1.3): every file in content/scenarios is
 * validated at startup. A valid file is playable; an invalid one is left out
 * and its problems are listed on the Scenarios screen instead of crashing the app.
 */
import { validateScenarioFile, type ScenarioFile } from './scenarios';

export interface ScenarioRegistry {
  readonly scenarios: readonly ScenarioFile[];
  readonly problems: readonly string[];
}

export function buildScenarioRegistry(files: Readonly<Record<string, unknown>>): ScenarioRegistry {
  const scenarios: ScenarioFile[] = [];
  const problems: string[] = [];
  for (const [path, raw] of Object.entries(files).sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const name = path.slice(path.lastIndexOf('/') + 1);
    const checked = validateScenarioFile(raw);
    if (!checked.ok) {
      problems.push(...checked.problems.map((p) => `${name}: ${p}`));
      continue;
    }
    const s = checked.value;
    if (name !== `scenario-${s.id}.json`) problems.push(`${name}: the file name must be scenario-${s.id}.json`);
    else if (scenarios.some((o) => o.id === s.id)) problems.push(`${name}: scenario ${s.id} is defined twice`);
    else if (scenarios.some((o) => o.modeId === s.modeId)) problems.push(`${name}: modeId "${s.modeId}" is already used by another scenario`);
    else scenarios.push(s);
  }
  scenarios.sort((a, b) => a.id.localeCompare(b.id, 'en'));
  return { scenarios, problems };
}

const files = import.meta.glob<unknown>('../../content/scenarios/*.json', { eager: true, import: 'default' });

/** The scenarios shipped with this version. */
export const SHIPPED_SCENARIOS: ScenarioRegistry = buildScenarioRegistry(files);
