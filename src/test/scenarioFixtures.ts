/**
 * Seed fixtures per scenario (TASK-4.2+): baseline policies run on a fixed
 * fixture seed (pinned in scenario-fixtures.json) and on a set of balance seeds.
 */
import { modeForScenario } from '../features/play/modes';
import { IDLE, playPolicy, type PolicyOutcome, type QuotePolicy } from './scenarioPolicies';

export const TIGHT: QuotePolicy = { name: 'tight', halfSpreadTicks: 1, size: 2, requoteEverySec: 10, inventoryBand: 8 };
export const WIDE: QuotePolicy = { name: 'wide', halfSpreadTicks: 6, size: 2, requoteEverySec: 10, inventoryBand: 8 };
export const BASELINES: readonly QuotePolicy[] = [IDLE, TIGHT, WIDE];
export const BALANCE_SEEDS = ['balance1', 'balance2', 'balance3', 'balance4', 'balance5', 'balance6', 'balance7', 'balance8'] as const;

/** Scenario id -> fixture seed. */
export const FIXTURE_SEEDS: Readonly<Record<string, string>> = { S01: 'firstquote', S02: 'tightorwide' };

export function fixtureOutcomes(scenarioId: string, seed: string): PolicyOutcome[] {
  const mode = modeForScenario(scenarioId);
  if (mode === undefined) throw new Error(`no scenario ${scenarioId}`);
  return BASELINES.map((p) => playPolicy(mode, seed, p).outcome);
}
