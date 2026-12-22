/**
 * Game modes offered on the Play screen (TASK-2.2.2, 2.2.3).
 *
 * Each mode pairs a learner-facing description with the exact scenario and
 * engine options it starts, so choosing a mode always opens the same market
 * for a given seed. Classic uses the reviewed sample scenario S01.
 * Volatility Storm (S09) and Informed Traders (S04) are provisional presets
 * that reuse the ids planned in docs/GAME_DESIGN.md; the reviewed scenario
 * files from TASK-4.3 and TASK-4.6 replace them. Shocks and fees live in
 * engine options because scenario schema v1 has no field for them yet.
 *
 * Descriptions are public: they never reveal when or how far a private shock
 * moves fair value.
 */
import scenarioS01 from '../../../examples/scenario-S01.json';
import type { EngineOptions } from '../../core/sim';
import type { Difficulty, ScenarioDefinition } from '../../core/types';

export type GameModeId = 'classic' | 'storm' | 'informed';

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
  readonly scenario: ScenarioDefinition;
  readonly engineOptions: Pick<EngineOptions, 'fees' | 'shocks'>;
}

const S01 = scenarioS01 as ScenarioDefinition;

export const DIFFICULTY_LABEL: Readonly<Record<Difficulty, string>> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

/** Simulated session length as text, e.g. "2 minutes" or "90 seconds". */
export function sessionLength(durationVirtualSec: number): string {
  return durationVirtualSec % 60 === 0 ? `${durationVirtualSec / 60} minutes` : `${durationVirtualSec} seconds`;
}

export const GAME_MODES: readonly GameMode[] = [
  {
    id: 'classic',
    title: 'Classic',
    summary: 'A calm market with steady customer flow. Learn to quote both sides and earn the spread.',
    difficulty: 'beginner',
    goal: 'Keep a two-sided quote, collect the spread on fills and end with inventory under control.',
    estimatedMinutes: 5,
    rules: [
      'You start with 10,000.00 in cash and 10 units of SYNTH-USD.',
      'Your position must stay between 0 and 25 units; short selling is not allowed.',
      'Orders that would break the limit, or need more cash or units than you have free, are rejected with the reason.',
      'Trading is free in this mode: no fees.',
      'The market session lasts 2 minutes of simulated time.',
    ],
    scenario: S01,
    engineOptions: {},
  },
  {
    id: 'storm',
    title: 'Volatility Storm',
    summary: 'Busy, jumpy prices and a public news shock. Decide when to widen, cancel or reduce exposure.',
    difficulty: 'advanced',
    goal: 'Survive large public moves without being caught with a big position on the wrong side.',
    estimatedMinutes: 6,
    rules: [
      'You start with 10,000.00 in cash and no units; short selling is allowed down to -15 units.',
      'Your position must stay between -15 and 15 units.',
      'Prices move fast, and a public headline will hit the market during the session.',
      'Trading is free in this mode: no fees.',
      'The market session lasts 90 seconds of simulated time.',
    ],
    scenario: {
      ...S01,
      id: 'S09',
      title: 'Volatility Storm',
      difficulty: 'advanced',
      durationVirtualSec: 90,
      portfolio: { ...S01.portfolio, initialInventory: 0, maxAbsInventory: 15, shortAllowed: true },
      agents: [
        { type: 'noise_taker', count: 6 },
        { type: 'uninformed_maker', count: 2 },
      ],
      eventModel: { type: 'shock', activityPerMinute: 60, volatilityTicks: 12 },
    },
    engineOptions: {
      shocks: [{ id: 'storm-downgrade', atMs: 45_000, deltaTicks: -60, headline: 'Ratings agency downgrades SYNTH', visibility: 'public' }],
    },
  },
  {
    id: 'informed',
    title: 'Informed Traders',
    summary: 'Some traders know something you do not. Learn why fills can be bad news.',
    difficulty: 'intermediate',
    goal: 'Spot one-sided flow, adjust your quotes and limit losses to better-informed traders.',
    estimatedMinutes: 6,
    rules: [
      'You start with 10,000.00 in cash and 10 units of SYNTH-USD.',
      'Your position must stay between 0 and 25 units; short selling is not allowed.',
      'At least one trader receives private information about the asset before you do.',
      'Hidden information is only explained after the run ends.',
      'Trading is free in this mode: no fees.',
      'The market session lasts 2 minutes of simulated time.',
    ],
    scenario: {
      ...S01,
      id: 'S04',
      // Version 2 had no inventory_maker; version 3 brings it back, fixed (ADR-0009).
      version: 3,
      title: 'Informed Traders',
      difficulty: 'intermediate',
      agents: [
        { type: 'noise_taker', count: 4 },
        { type: 'uninformed_maker', count: 1 },
        { type: 'inventory_maker', count: 1 },
        { type: 'informed_trader', count: 1 },
      ],
      eventModel: { type: 'mixed', activityPerMinute: 30, volatilityTicks: 6 },
      revealPolicy: 'reveal_private_after_finish',
    },
    engineOptions: {
      shocks: [{ id: 'informed-private', atMs: 50_000, deltaTicks: 35, headline: 'Private upgrade', visibility: 'private' }],
    },
  },
];

export function findMode(id: string): GameMode | undefined {
  return GAME_MODES.find((m) => m.id === id);
}

/** Scenario ids a lesson can send the player to (one per mode until the scenario loader, TASK-4.1). */
export const PLAYABLE_SCENARIO_IDS: ReadonlySet<string> = new Set(GAME_MODES.map((m) => m.scenario.id));

export function modeForScenario(scenarioId: string): GameMode | undefined {
  return GAME_MODES.find((m) => m.scenario.id === scenarioId);
}
