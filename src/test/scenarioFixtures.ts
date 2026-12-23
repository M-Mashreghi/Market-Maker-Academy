/**
 * Seed fixtures per scenario (TASK-4.2, TASK-4.3): baseline policies run on a
 * fixed fixture seed (pinned in scenario-fixtures.json) and on balance seeds.
 */
import { modeForScenario } from '../features/play/modes';
import { IDLE, playPolicy, type PolicyOutcome, type QuotePolicy } from './scenarioPolicies';

export const TIGHT: QuotePolicy = { name: 'tight', halfSpreadTicks: 1, size: 2, requoteEverySec: 10, inventoryBand: 8 };
export const WIDE: QuotePolicy = { name: 'wide', halfSpreadTicks: 6, size: 2, requoteEverySec: 10, inventoryBand: 8 };
/** Quotes 2 ticks each side every 5 s and ignores what it holds. */
export const IGNORES_INVENTORY: QuotePolicy = { name: 'ignores inventory', halfSpreadTicks: 2, size: 2, requoteEverySec: 5 };
/** Quotes 3 ticks each side every 5 s, both prices moved 2 ticks against each unit held. */
export const SKEWED: QuotePolicy = { name: 'skewed', halfSpreadTicks: 3, size: 2, requoteEverySec: 5, skewTicksPerUnit: 2 };

/** Quotes 2 ticks each side every 10 s and does not react to news. */
export const STALE: QuotePolicy = { name: 'ignores news', halfSpreadTicks: 2, size: 2, requoteEverySec: 10, inventoryBand: 8 };
/** The same, but cancels the moment a headline arrives and waits 10 s before quoting again. */
export const NEWS_AWARE: QuotePolicy = { ...STALE, name: 'reacts to news', newsPauseSec: 10 };

/** Joins the rival's price in S07: 2 ticks each side every 10 s. */
export const JOIN: QuotePolicy = { name: 'joins the rival', halfSpreadTicks: 2, size: 2, requoteEverySec: 10, inventoryBand: 8 };
/** Improves on the rival by 1 tick. */
export const IMPROVE: QuotePolicy = { ...JOIN, name: 'improves on the rival', halfSpreadTicks: 1 };

/** Quotes 3 ticks from the mark every 5 s, whatever the market's pace (S09, S10). */
export const STEADY: QuotePolicy = { name: 'same quote throughout', halfSpreadTicks: 3, size: 2, requoteEverySec: 5, inventoryBand: 8 };
/** The same, but 12 ticks from the mark during the S09 storm. */
export const ADAPTS: QuotePolicy = { ...STEADY, name: 'widens in the storm', halfSpreadFrom: [{ fromMs: 30_000, halfSpreadTicks: 12 }, { fromMs: 60_000, halfSpreadTicks: 3 }] };
/** S10: widens for the headline chapter and the storm. */
export const ADAPTS_TOURNAMENT: QuotePolicy = { ...STEADY, name: 'widens for news and storm', halfSpreadFrom: [{ fromMs: 60_000, halfSpreadTicks: 8 }, { fromMs: 120_000, halfSpreadTicks: 12 }] };

export const BALANCE_SEEDS = ['balance1', 'balance2', 'balance3', 'balance4', 'balance5', 'balance6', 'balance7', 'balance8'] as const;

/** Scenario id -> fixture seed and the baseline policies pinned for it. */
export const FIXTURES: Readonly<Record<string, { readonly seed: string; readonly policies: readonly QuotePolicy[] }>> = {
  S01: { seed: 'firstquote', policies: [IDLE, TIGHT, WIDE] },
  S02: { seed: 'tightorwide', policies: [IDLE, TIGHT, WIDE] },
  S03: { seed: 'inventorytrap', policies: [IDLE, IGNORES_INVENTORY, SKEWED] },
  S04: { seed: 'informedflow', policies: [IDLE, TIGHT, WIDE] },
  S05: { seed: 'breakingnews', policies: [IDLE, STALE, NEWS_AWARE] },
  S06: { seed: 'thinmarket', policies: [IDLE, TIGHT, WIDE] },
  S07: { seed: 'rivalmaker', policies: [IDLE, JOIN, IMPROVE] },
  S08: { seed: 'slowlink', policies: [IDLE, STALE, NEWS_AWARE] },
  S09: { seed: 'stormfront', policies: [IDLE, STEADY, ADAPTS] },
  S10: { seed: 'tournament', policies: [IDLE, STEADY, ADAPTS_TOURNAMENT] },
};

/** Labels used in the walkthrough tables of docs/scenarios. */
export const POLICY_LABEL: Readonly<Record<string, string>> = {
  'no action': 'No action: never quote',
  tight: 'Tight: 1 tick from the mark, 2 units, re-quoted every 10 s',
  wide: 'Wide: 6 ticks from the mark, 2 units, re-quoted every 10 s',
  'ignores inventory': 'Ignores inventory: 2 ticks from the mark, 2 units, re-quoted every 5 s',
  skewed: 'Skewed: 3 ticks from a mark moved 2 ticks per unit held, 2 units, re-quoted every 5 s',
  'ignores news': 'Ignores news: 2 ticks from the mark, 2 units, re-quoted every 10 s',
  'reacts to news': 'Reacts to news: the same, but cancels when a headline arrives and waits 10 s',
  'same quote throughout': 'Same quote throughout: 3 ticks from the mark, 2 units, re-quoted every 5 s',
  'widens in the storm': 'Widens in the storm: the same, but 12 ticks from the mark from 0:30 to 1:00',
  'widens for news and storm': 'Widens for news and storm: the same, 8 ticks from 1:00 and 12 ticks from 2:00',
  'joins the rival': 'Joins the rival: 2 ticks from the mark, 2 units, re-quoted every 10 s',
  'improves on the rival': 'Improves on the rival: 1 tick from the mark, 2 units, re-quoted every 10 s',
};

export function fixtureOutcomes(scenarioId: string): PolicyOutcome[] {
  const mode = modeForScenario(scenarioId);
  const fixture = FIXTURES[scenarioId];
  if (mode === undefined || fixture === undefined) throw new Error(`no scenario fixture ${scenarioId}`);
  return fixture.policies.map((p) => playPolicy(mode, fixture.seed, p).outcome);
}

/** Three stable QA seeds per scenario (TASK-4.6.4): the walkthrough seed, then two more. */
export const qaSeeds = (scenarioId: string): string[] => [FIXTURES[scenarioId]?.seed ?? `qa${scenarioId.toLowerCase()}seed0`, `qa${scenarioId.toLowerCase()}seed1`, `qa${scenarioId.toLowerCase()}seed2`];
