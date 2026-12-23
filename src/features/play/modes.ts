/**
 * Game modes offered on the Play screen (TASK-2.2.2, TASK-4.1).
 *
 * Each mode is one validated scenario file in content/scenarios: the exact
 * scenario and engine options it starts, so choosing a mode always opens the
 * same market for a given seed, plus its learner-facing text. Rules are
 * generated from the scenario's numbers (`scenarioRules`).
 *
 * Descriptions are public: the validator refuses a file whose public text
 * mentions a private shock.
 */
import type { EngineOptions } from '../../core/sim';
import type { Difficulty, ScenarioDefinition } from '../../core/types';
import { SHIPPED_SCENARIOS } from '../../content/scenarioRegistry';
import { engineOptions, engineScenario, scenarioRules, type ScenarioChapter, type ScenarioCheckpoint, type ScenarioFile } from '../../content/scenarios';

/** A scenario's `modeId`, used in run links (`classic-3f9a0c2b7d1e`). */
export type GameModeId = string;

export interface GameMode {
  readonly id: GameModeId;
  readonly title: string;
  readonly summary: string;
  readonly difficulty: Difficulty;
  /** What the player is trying to achieve. */
  readonly goal: string;
  /** Rough wall-clock play length; the market session itself is `scenario.durationVirtualSec`. */
  readonly estimatedMinutes: number;
  readonly rules: readonly string[];
  readonly objectives: readonly string[];
  readonly skillTags: readonly string[];
  /** Review checkpoints where the practice clock holds (TASK-4.4.3). */
  readonly checkpoints: readonly ScenarioCheckpoint[];
  /** Simulated delay of player commands in ms; 0 means they act at once (TASK-4.5.2). */
  readonly latencyMs: number;
  /** Named parts of the session, scored separately in the debrief (TASK-4.6). */
  readonly chapters: readonly ScenarioChapter[];
  /** Lessons to study first (TASK-4.6.3). */
  readonly prerequisiteLessons: readonly string[];
  /** Schema version of the scenario file this mode was loaded from. */
  readonly scenarioSchemaVersion: number;
  readonly scenario: ScenarioDefinition;
  readonly engineOptions: Pick<EngineOptions, 'fees' | 'shocks'>;
}

export const DIFFICULTY_LABEL: Readonly<Record<Difficulty, string>> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

/** Simulated session length as text, e.g. "2 minutes" or "90 seconds". */
export function sessionLength(durationVirtualSec: number): string {
  if (durationVirtualSec === 60) return '1 minute';
  return durationVirtualSec % 60 === 0 ? `${durationVirtualSec / 60} minutes` : `${durationVirtualSec} seconds`;
}

export function modeFromScenario(s: ScenarioFile): GameMode {
  return {
    id: s.modeId,
    title: s.title,
    summary: s.summary,
    difficulty: s.difficulty,
    goal: s.goal,
    estimatedMinutes: s.estimatedMinutes,
    rules: scenarioRules(s),
    objectives: s.objectives,
    skillTags: s.skillTags,
    checkpoints: s.checkpoints ?? [],
    latencyMs: s.latencyMs ?? 0,
    chapters: s.chapters ?? [],
    prerequisiteLessons: s.prerequisiteLessons ?? [],
    scenarioSchemaVersion: s.schemaVersion,
    scenario: engineScenario(s),
    engineOptions: engineOptions(s),
  };
}

const DIFFICULTY_ORDER: readonly Difficulty[] = ['beginner', 'intermediate', 'advanced'];

/** Every playable mode, easiest first, then by scenario id. */
export const GAME_MODES: readonly GameMode[] = SHIPPED_SCENARIOS.scenarios
  .map(modeFromScenario)
  .sort((a, b) => DIFFICULTY_ORDER.indexOf(a.difficulty) - DIFFICULTY_ORDER.indexOf(b.difficulty) || a.scenario.id.localeCompare(b.scenario.id, 'en'));

/**
 * Community scenarios imported in this tab (TASK-7.4), after validation and
 * the player's confirmation. Memory only: a reload forgets them. They are
 * playable through the same run links, but never part of the daily
 * challenge, saved runs, history or achievements.
 */
const community = new Map<GameModeId, GameMode>();

export function registerCommunityMode(mode: GameMode): void {
  if (GAME_MODES.some((m) => m.id === mode.id || m.scenario.id === mode.scenario.id)) throw new Error('A community scenario cannot replace a shipped one.');
  community.set(mode.id, mode);
}

export function communityModes(): readonly GameMode[] {
  return [...community.values()];
}

export function isShippedMode(id: string): boolean {
  return GAME_MODES.some((m) => m.id === id);
}

export function findMode(id: string): GameMode | undefined {
  return GAME_MODES.find((m) => m.id === id) ?? community.get(id);
}

/** Scenario ids a lesson can send the player to. */
export const PLAYABLE_SCENARIO_IDS: ReadonlySet<string> = new Set(GAME_MODES.map((m) => m.scenario.id));

export function modeForScenario(scenarioId: string): GameMode | undefined {
  return GAME_MODES.find((m) => m.scenario.id === scenarioId);
}
