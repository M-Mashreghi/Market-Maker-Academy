/**
 * Community scenario import (TASK-7.4). A scenario file from someone else is
 * untrusted data. It is checked in this order, and refused with reasons at the
 * first failing step:
 *   1. size: at most MAX_SCENARIO_BYTES of UTF-8, checked before parsing;
 *   2. structure: nesting at most 6 levels and no number that would lose
 *      digits (`scanJsonText`), then `JSON.parse` (never `eval` or a script);
 *   3. content safety: no text that looks like a link, script or markup
 *      (`://`, `www.`, `javascript:`, `data:`, `<`, `>`), so nothing in a file
 *      can point a player elsewhere or carry code; text is rendered as plain
 *      text anyway;
 *   4. the full scenario schema and cross-field rules used for shipped
 *      scenarios (`validateScenarioFile`), including hidden-information rules;
 *   5. stricter community limits on size and cost (COMMUNITY_LIMITS), so an
 *      imported market stays small and quick to simulate;
 *   6. no clash with a shipped scenario id or mode id, and prerequisite
 *      lessons that exist.
 * Only after the player reviews the summary and confirms is the scenario made
 * playable, for this tab only.
 */
import { SHIPPED_ACADEMY } from '../../content/content';
import { validateScenarioFile, type ScenarioFile } from '../../content/scenarios';
import { scanJsonText } from '../replay/replayRecord';
import { GAME_MODES, modeFromScenario, type GameMode } from '../play/modes';

export const MAX_SCENARIO_BYTES = 32 * 1024;
export const SCENARIO_MAX_DEPTH = 6;

export const COMMUNITY_LIMITS = {
  maxDurationSec: 300,
  maxTotalAgents: 20,
  maxActivityPerMinute: 120,
  maxShocks: 8,
  maxVolatilityTicks: 200,
} as const;

const UNSAFE_TEXT = /:\/\/|www\.|javascript:|data:|[<>]/i;

export type ScenarioImport = { readonly ok: true; readonly scenario: ScenarioFile; readonly mode: GameMode } | { readonly ok: false; readonly problems: readonly string[] };

/** Every string in a parsed value, with its path. */
function strings(value: unknown, path: string, out: { path: string; text: string }[]): void {
  if (typeof value === 'string') out.push({ path, text: value });
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (typeof value === 'object' && value !== null) for (const [k, v] of Object.entries(value)) {
    strings(k, `${path} (key)`, out);
    strings(v, `${path}.${k}`, out);
  }
}

export function parseScenarioImport(text: string): ScenarioImport {
  const refuse = (...problems: string[]) => ({ ok: false, problems }) as const;
  if (text.length > MAX_SCENARIO_BYTES || new TextEncoder().encode(text).length > MAX_SCENARIO_BYTES) return refuse(`The file is larger than ${MAX_SCENARIO_BYTES / 1024} KB, so it was not read.`);
  const unsafe = scanJsonText(text, SCENARIO_MAX_DEPTH);
  if (unsafe !== null) return refuse(unsafe);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return refuse('The file is not valid JSON.');
  }
  const found: { path: string; text: string }[] = [];
  strings(value, '$', found);
  const links = found.filter((s) => UNSAFE_TEXT.test(s.text));
  if (links.length > 0) return refuse(...links.slice(0, 5).map((s) => `${s.path}: text may not contain links, scripts or markup (found "${s.text.slice(0, 40)}").`));
  const checked = validateScenarioFile(value);
  if (!checked.ok) return refuse(...checked.problems.slice(0, 12));
  const s = checked.value;
  const problems: string[] = [];
  if (s.durationVirtualSec > COMMUNITY_LIMITS.maxDurationSec) problems.push(`$.durationVirtualSec: community scenarios last at most ${COMMUNITY_LIMITS.maxDurationSec} seconds.`);
  const agents = s.agents.reduce((n, a) => n + a.count, 0);
  if (agents > COMMUNITY_LIMITS.maxTotalAgents) problems.push(`$.agents: community scenarios have at most ${COMMUNITY_LIMITS.maxTotalAgents} agents in total, found ${agents}.`);
  if (s.eventModel.activityPerMinute > COMMUNITY_LIMITS.maxActivityPerMinute) problems.push(`$.eventModel.activityPerMinute: at most ${COMMUNITY_LIMITS.maxActivityPerMinute} for community scenarios.`);
  const vols = [s.eventModel.volatilityTicks, ...(s.eventModel.regimes ?? []).map((r) => r.volatilityTicks)];
  if (Math.max(...vols) > COMMUNITY_LIMITS.maxVolatilityTicks) problems.push(`$.eventModel: volatility of at most ${COMMUNITY_LIMITS.maxVolatilityTicks} ticks for community scenarios.`);
  if (s.shocks.length > COMMUNITY_LIMITS.maxShocks) problems.push(`$.shocks: at most ${COMMUNITY_LIMITS.maxShocks}.`);
  if (GAME_MODES.some((m) => m.scenario.id === s.id)) problems.push(`$.id: ${s.id} is a shipped scenario; give your scenario an unused id such as S90.`);
  if (GAME_MODES.some((m) => m.id === s.modeId)) problems.push(`$.modeId: "${s.modeId}" is a shipped mode; choose another name.`);
  if (/[^a-z]/.test(s.modeId)) problems.push('$.modeId: community mode ids use lower-case letters only, so run links stay unambiguous.');
  const lessons = SHIPPED_ACADEMY.ok ? new Set(SHIPPED_ACADEMY.value.lessons.map((l) => l.id)) : new Set<string>();
  for (const l of s.prerequisiteLessons ?? []) if (!lessons.has(l)) problems.push(`$.prerequisiteLessons: lesson ${l} does not exist.`);
  if (problems.length > 0) return refuse(...problems);
  return { ok: true, scenario: s, mode: modeFromScenario(s) };
}

/** Public facts for the review step: numbers only, and no private headline. */
export function reviewFacts(s: ScenarioFile): string[] {
  const priv = s.shocks.filter((x) => x.visibility === 'private').length;
  return [
    `Scenario ${s.id} version ${s.version}, mode "${s.modeId}", ${s.difficulty}.`,
    `Session of ${s.durationVirtualSec} seconds of market time on ${s.asset.symbol}, starting at ${s.asset.initialMidTicks} ticks.`,
    `Agents: ${s.agents.map((a) => `${a.count} ${a.type.replaceAll('_', ' ')}`).join(', ')}.`,
    `Activity ${s.eventModel.activityPerMinute} per minute, volatility ${s.eventModel.volatilityTicks} ticks${s.eventModel.regimes === undefined ? '' : `, ${s.eventModel.regimes.length} regimes`}.`,
    `Fees: maker ${s.fees.makerBps} and taker ${s.fees.takerBps} basis points. Position limit ${s.portfolio.maxAbsInventory} units.`,
    `${s.shocks.length - priv} public and ${priv} hidden price shocks (hidden headlines are not shown before the run${s.revealPolicy === 'reveal_private_after_finish' ? '; they are revealed in the debrief' : ''}).`,
  ];
}
