/**
 * Playable scenario files (TASK-4.1): one JSON file per scenario under
 * content/scenarios/, schema v2 (specs/schemas/scenario-v2.schema.json).
 * A file holds the engine's scenario definition (schema v1 fields), its fees
 * and news shocks, and the player-facing text. Adding a valid file adds a
 * game mode; the engine does not change.
 *
 * The same rules are checked offline by scripts/contract_validator.py.
 */
import type { EngineOptions } from '../core/sim';
import type { AgentType, BasisPoints, Difficulty, EventModelType, RevealPolicy, ScenarioDefinition } from '../core/types';
import { Checker, type Obj, type Validated } from './schema';

export interface ScenarioShock {
  readonly id: string;
  readonly atMs: number;
  readonly deltaTicks: number;
  readonly headline: string;
  readonly visibility: 'public' | 'private';
}

export interface ScenarioFile {
  readonly schemaVersion: 2;
  readonly id: string;
  readonly version: number;
  /** Short name used in run links: `<modeId>-<seed>`. */
  readonly modeId: string;
  readonly title: string;
  readonly summary: string;
  readonly goal: string;
  readonly difficulty: Difficulty;
  readonly estimatedMinutes: number;
  readonly durationVirtualSec: number;
  readonly asset: ScenarioDefinition['asset'];
  readonly portfolio: ScenarioDefinition['portfolio'];
  readonly agents: ScenarioDefinition['agents'];
  readonly eventModel: ScenarioDefinition['eventModel'];
  readonly fees: { readonly makerBps: number; readonly takerBps: number };
  readonly shocks: readonly ScenarioShock[];
  readonly scoring: ScenarioDefinition['scoring'];
  readonly revealPolicy: RevealPolicy;
  readonly skillTags: readonly string[];
  /** Extra rules shown to the player, after the generated ones. */
  readonly notes: readonly string[];
  readonly objectives: readonly string[];
  /** Optional review checkpoints for guided play (TASK-4.4.3). */
  readonly checkpoints?: readonly ScenarioCheckpoint[];
  /** Optional simulated delay of every player command, in ms (TASK-4.5.2). */
  readonly latencyMs?: number;
  /** Optional named parts of the session, scored separately in the debrief (TASK-4.6). */
  readonly chapters?: readonly ScenarioChapter[];
  /** Lessons to study before this scenario (TASK-4.6.3). */
  readonly prerequisiteLessons?: readonly string[];
}

export interface ScenarioChapter {
  /** Start of the chapter: 0 for the first, then round boundaries (multiples of 10,000 ms). */
  readonly fromMs: number;
  readonly title: string;
}

export interface ScenarioCheckpoint {
  /** A round boundary: a multiple of 10,000 ms. */
  readonly atMs: number;
  readonly title: string;
  readonly text: string;
}

const AGENT_TYPES: readonly AgentType[] = ['noise_taker', 'uninformed_maker', 'informed_trader', 'inventory_maker'];
const EVENT_MODELS: readonly EventModelType[] = ['calm', 'shock', 'informed', 'mixed'];
const DIFFICULTIES: readonly Difficulty[] = ['beginner', 'intermediate', 'advanced'];
const OPTIONAL = ['checkpoints', 'latencyMs', 'chapters', 'prerequisiteLessons'];
const REQUIRED = ['schemaVersion', 'id', 'version', 'modeId', 'title', 'summary', 'goal', 'difficulty', 'estimatedMinutes', 'durationVirtualSec', 'asset', 'portfolio', 'agents', 'eventModel', 'fees', 'shocks', 'scoring', 'revealPolicy', 'skillTags', 'notes', 'objectives'];

/** Structure, ranges and the semantic rules every scenario must meet. */
export function validateScenarioFile(value: unknown): Validated<ScenarioFile> {
  const c = new Checker();
  if (!c.object(value, '$', REQUIRED, OPTIONAL)) return c.done(value);
  const v = value as Obj;
  if (v.schemaVersion !== 2) c.fail('$.schemaVersion', `this app reads scenario files of schema version 2, found ${JSON.stringify(v.schemaVersion)}`);
  c.string(v.id, '$.id', 3, 3, /^S[0-9]{2}$/);
  c.int(v.version, '$.version', 1, 1_000_000);
  c.string(v.modeId, '$.modeId', 3, 16, /^[a-z][a-z0-9]{2,15}$/);
  c.string(v.title, '$.title', 3, 100);
  c.string(v.summary, '$.summary', 10, 200);
  c.string(v.goal, '$.goal', 10, 200);
  c.oneOf(v.difficulty, '$.difficulty', DIFFICULTIES);
  c.int(v.estimatedMinutes, '$.estimatedMinutes', 1, 60);
  c.int(v.durationVirtualSec, '$.durationVirtualSec', 10, 1_800);
  if (c.object(v.asset, '$.asset', ['symbol', 'initialMidTicks', 'tickValueMinor'])) {
    const a = v.asset;
    c.string(a.symbol, '$.asset.symbol', 3, 16, /^[A-Z][A-Z0-9-]{2,15}$/);
    c.int(a.initialMidTicks, '$.asset.initialMidTicks', 1, 100_000_000);
    c.int(a.tickValueMinor, '$.asset.tickValueMinor', 1, 10_000);
  }
  if (c.object(v.portfolio, '$.portfolio', ['initialCashMinor', 'initialInventory', 'maxAbsInventory', 'shortAllowed'])) {
    const p = v.portfolio;
    c.int(p.initialCashMinor, '$.portfolio.initialCashMinor', 0, 1_000_000_000_000);
    c.int(p.initialInventory, '$.portfolio.initialInventory', 0, 1_000_000);
    c.int(p.maxAbsInventory, '$.portfolio.maxAbsInventory', 1, 1_000_000);
    if (typeof p.shortAllowed !== 'boolean') c.fail('$.portfolio.shortAllowed', 'expected true or false');
  }
  c.array(v.agents, '$.agents', 1, 50, (a, path) => {
    if (c.object(a, path, ['type', 'count'], ['halfSpreadTicks', 'maxOrderQuantity'])) {
      c.oneOf(a.type, `${path}.type`, AGENT_TYPES);
      c.int(a.count, `${path}.count`, 1, 25);
      if (a.halfSpreadTicks !== undefined) {
        c.int(a.halfSpreadTicks, `${path}.halfSpreadTicks`, 1, 50);
        if (a.type !== 'uninformed_maker' && a.type !== 'inventory_maker') c.fail(`${path}.halfSpreadTicks`, 'only market makers quote a spread');
      }
      if (a.maxOrderQuantity !== undefined) c.int(a.maxOrderQuantity, `${path}.maxOrderQuantity`, 1, 20);
    }
  });
  if (c.object(v.eventModel, '$.eventModel', ['type', 'activityPerMinute', 'volatilityTicks'], ['regimes'])) {
    c.oneOf(v.eventModel.type, '$.eventModel.type', EVENT_MODELS);
    c.int(v.eventModel.activityPerMinute, '$.eventModel.activityPerMinute', 1, 300);
    c.int(v.eventModel.volatilityTicks, '$.eventModel.volatilityTicks', 0, 10_000);
    if (v.eventModel.regimes !== undefined) {
      c.array(v.eventModel.regimes, '$.eventModel.regimes', 1, 6, (r, path) => {
        if (c.object(r, path, ['fromMs', 'volatilityTicks'])) {
          c.int(r.fromMs, `${path}.fromMs`, 0, 1_800_000);
          c.int(r.volatilityTicks, `${path}.volatilityTicks`, 0, 10_000);
        }
      });
    }
  }
  if (c.object(v.fees, '$.fees', ['makerBps', 'takerBps'])) {
    c.int(v.fees.makerBps, '$.fees.makerBps', 0, 100);
    c.int(v.fees.takerBps, '$.fees.takerBps', 0, 100);
  }
  c.array(v.shocks, '$.shocks', 0, 8, (s, path) => {
    if (c.object(s, path, ['id', 'atMs', 'deltaTicks', 'headline', 'visibility'])) {
      c.string(s.id, `${path}.id`, 2, 41, /^[a-z][a-z0-9-]{1,40}$/);
      c.int(s.atMs, `${path}.atMs`, 1, 1_800_000);
      c.int(s.deltaTicks, `${path}.deltaTicks`, -100_000, 100_000);
      c.string(s.headline, `${path}.headline`, 3, 120);
      c.oneOf(s.visibility, `${path}.visibility`, ['public', 'private']);
    }
  });
  if (c.object(v.scoring, '$.scoring', ['rubricVersion', 'riskLimitPenalty'])) {
    c.int(v.scoring.rubricVersion, '$.scoring.rubricVersion', 1, 1_000);
    c.int(v.scoring.riskLimitPenalty, '$.scoring.riskLimitPenalty', 0, 1_000_000);
  }
  c.oneOf(v.revealPolicy, '$.revealPolicy', ['public_only', 'reveal_private_after_finish']);
  c.array(v.skillTags, '$.skillTags', 1, 6, (t, path) => c.string(t, path, 2, 31, /^[a-z][a-z0-9-]{1,30}$/));
  c.array(v.notes, '$.notes', 0, 6, (t, path) => c.string(t, path, 5, 200));
  c.array(v.objectives, '$.objectives', 1, 4, (t, path) => c.string(t, path, 5, 200));
  if (v.checkpoints !== undefined) {
    c.array(v.checkpoints, '$.checkpoints', 0, 4, (k, path) => {
      if (c.object(k, path, ['atMs', 'title', 'text'])) {
        c.int(k.atMs, `${path}.atMs`, 10_000, 1_800_000);
        c.string(k.title, `${path}.title`, 3, 60);
        c.string(k.text, `${path}.text`, 10, 300);
      }
    });
  }
  if (v.latencyMs !== undefined) c.int(v.latencyMs, '$.latencyMs', 100, 5_000);
  if (v.chapters !== undefined) {
    c.array(v.chapters, '$.chapters', 2, 6, (k, path) => {
      if (c.object(k, path, ['fromMs', 'title'])) {
        c.int(k.fromMs, `${path}.fromMs`, 0, 1_800_000);
        c.string(k.title, `${path}.title`, 3, 40);
      }
    });
  }
  if (v.prerequisiteLessons !== undefined) c.array(v.prerequisiteLessons, '$.prerequisiteLessons', 1, 4, (l, path) => c.string(l, path, 3, 3, /^L[0-9]{2}$/));
  if (c.problems.length > 0) return c.done(value);
  for (const p of scenarioRuleProblems(value as unknown as ScenarioFile)) c.fail(p.path, p.message);
  return c.done(value);
}

/** Rules across fields; the Python validator implements the same list. */
export function scenarioRuleProblems(s: ScenarioFile): { path: string; message: string }[] {
  const out: { path: string; message: string }[] = [];
  const fail = (path: string, message: string) => out.push({ path, message });
  if (s.portfolio.initialInventory > s.portfolio.maxAbsInventory) fail('$.portfolio.initialInventory', `${s.portfolio.initialInventory} exceeds maxAbsInventory ${s.portfolio.maxAbsInventory}`);
  if (s.portfolio.initialCashMinor + s.portfolio.initialInventory * s.asset.initialMidTicks * s.asset.tickValueMinor > Number.MAX_SAFE_INTEGER) fail('$.portfolio', 'initial cash plus inventory value exceeds the safe integer range');
  if (new Set(s.skillTags).size !== s.skillTags.length) fail('$.skillTags', 'duplicate skill tag');
  const types = new Set(s.agents.map((a) => a.type));
  if (!types.has('noise_taker') && !types.has('informed_trader')) fail('$.agents', 'needs a noise_taker or informed_trader: without takers nobody ever trades with the player');
  if (s.agents.reduce((n, a) => n + a.count, 0) > 25) fail('$.agents', 'more than 25 agents in total');
  const ids = s.shocks.map((x) => x.id);
  if (new Set(ids).size !== ids.length) fail('$.shocks', 'duplicate shock id');
  s.shocks.forEach((x, i) => {
    if (x.atMs >= s.durationVirtualSec * 1_000) fail(`$.shocks[${i}].atMs`, `the shock at ${x.atMs} ms is not before the end of the session (${s.durationVirtualSec * 1_000} ms)`);
    if (i > 0 && x.atMs < (s.shocks[i - 1]?.atMs ?? 0)) fail(`$.shocks[${i}].atMs`, 'shocks must be listed in time order');
  });
  let low = s.asset.initialMidTicks;
  let level = s.asset.initialMidTicks;
  for (const x of s.shocks) {
    level += x.deltaTicks;
    low = Math.min(low, level);
  }
  const regimes = s.eventModel.regimes ?? [];
  regimes.forEach((r, i) => {
    if (i === 0 && (r.fromMs !== 0 || r.volatilityTicks !== s.eventModel.volatilityTicks)) fail('$.eventModel.regimes[0]', 'the first regime starts at 0 ms with the scenario volatilityTicks');
    if (r.fromMs % 1_000 !== 0) fail(`$.eventModel.regimes[${i}].fromMs`, `regimes switch on whole seconds, found ${r.fromMs}`);
    if (r.fromMs >= s.durationVirtualSec * 1_000) fail(`$.eventModel.regimes[${i}].fromMs`, `${r.fromMs} ms is not before the end of the session`);
    if (i > 0 && r.fromMs <= (regimes[i - 1] as { fromMs: number }).fromMs) fail(`$.eventModel.regimes[${i}].fromMs`, 'regimes must be in time order');
  });
  const maxVol = Math.max(s.eventModel.volatilityTicks, ...regimes.map((r) => r.volatilityTicks));
  if (low - 10 * maxVol < 1) fail('$.shocks', `the price could fall to zero: the lowest shock level ${low} leaves less than 10 x volatilityTicks (${10 * maxVol}) above 1 tick`);
  const privateShocks = s.shocks.filter((x) => x.visibility === 'private');
  if (privateShocks.length > 0) {
    if (!types.has('informed_trader')) fail('$.shocks', 'a private shock needs an informed_trader to act on it; otherwise nothing in the market reflects it');
    if (s.revealPolicy !== 'reveal_private_after_finish') fail('$.revealPolicy', 'a scenario with private shocks must reveal them after the run (reveal_private_after_finish)');
    const publicText = [s.title, s.summary, s.goal, ...s.notes, ...s.objectives, ...(s.checkpoints ?? []).flatMap((k) => [k.title, k.text]), ...(s.chapters ?? []).map((k) => k.title)].join('\n').toLowerCase();
    for (const x of privateShocks) {
      if (publicText.includes(x.headline.toLowerCase())) fail('$', `public text mentions the private headline "${x.headline}"`);
    }
  }
  const chapters = s.chapters ?? [];
  chapters.forEach((k, i) => {
    if (i === 0 && k.fromMs !== 0) fail('$.chapters[0].fromMs', 'the first chapter starts at 0 ms');
    if (k.fromMs % 10_000 !== 0) fail(`$.chapters[${i}].fromMs`, `chapters start on round boundaries (multiples of 10000 ms), found ${k.fromMs}`);
    if (k.fromMs >= s.durationVirtualSec * 1_000) fail(`$.chapters[${i}].fromMs`, `${k.fromMs} ms is not before the end of the session`);
    if (i > 0 && k.fromMs <= (chapters[i - 1] as ScenarioChapter).fromMs) fail(`$.chapters[${i}].fromMs`, 'chapters must be in time order');
  });
  if (new Set(s.prerequisiteLessons ?? []).size !== (s.prerequisiteLessons ?? []).length) fail('$.prerequisiteLessons', 'lessons are listed once each');
  const checkpoints = s.checkpoints ?? [];
  checkpoints.forEach((k, i) => {
    if (k.atMs % 10_000 !== 0) fail(`$.checkpoints[${i}].atMs`, `checkpoints fall on round boundaries (multiples of 10000 ms), found ${k.atMs}`);
    if (k.atMs >= s.durationVirtualSec * 1_000) fail(`$.checkpoints[${i}].atMs`, `${k.atMs} ms is not before the end of the session`);
    if (i > 0 && k.atMs <= (checkpoints[i - 1]?.atMs ?? 0)) fail(`$.checkpoints[${i}].atMs`, 'checkpoints must be in time order, one per round boundary');
    if (privateShocks.some((x) => x.atMs <= k.atMs && k.atMs < x.atMs + 10_000)) fail(`$.checkpoints[${i}].atMs`, 'a checkpoint within 10 seconds after a private shock would reveal when it happened');
  });
  if (types.has('informed_trader') && s.revealPolicy !== 'reveal_private_after_finish') fail('$.revealPolicy', 'a scenario with informed traders must explain their information after the run (reveal_private_after_finish)');
  if (s.difficulty === 'beginner' && (types.has('informed_trader') || privateShocks.length > 0)) fail('$.difficulty', 'beginner scenarios have no informed traders or private information');
  return out;
}

/** The engine's scenario definition (schema v1 fields only). */
export function engineScenario(s: ScenarioFile): ScenarioDefinition {
  return {
    schemaVersion: 1,
    id: s.id,
    version: s.version,
    title: s.title,
    difficulty: s.difficulty,
    durationVirtualSec: s.durationVirtualSec,
    asset: s.asset,
    portfolio: s.portfolio,
    agents: s.agents,
    eventModel: s.eventModel,
    scoring: s.scoring,
    revealPolicy: s.revealPolicy,
  };
}

/** Fees and shocks for the engine; zero fees and no shocks are left out, as before scenario files existed. */
export function engineOptions(s: ScenarioFile): Pick<EngineOptions, 'fees' | 'shocks'> {
  const fees = s.fees.makerBps === 0 && s.fees.takerBps === 0 ? {} : { fees: { makerBps: s.fees.makerBps as BasisPoints, takerBps: s.fees.takerBps as BasisPoints } };
  return { ...fees, ...(s.shocks.length === 0 ? {} : { shocks: s.shocks }) };
}

const money = (minor: number) => (minor / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const units = (n: number) => `${n.toLocaleString('en-US')} ${n === 1 ? 'unit' : 'units'}`;
const bps = (n: number) => `${(n / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;

/** Player-facing rules generated from the numbers, so text and engine never disagree. */
const seconds = (ms: number) => `${(ms / 1_000).toLocaleString('en-US', { maximumFractionDigits: 1 })} ${ms === 1_000 ? 'second' : 'seconds'}`;

const minutes = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1_000) % 60).padStart(2, '0')}`;

export function scenarioRules(s: ScenarioFile): string[] {
  const p = s.portfolio;
  const start = p.initialInventory === 0 ? 'no units' : `${units(p.initialInventory)} of ${s.asset.symbol}`;
  const rules = [
    p.shortAllowed
      ? `You start with ${money(p.initialCashMinor)} in cash and ${start}; short selling is allowed down to -${p.maxAbsInventory.toLocaleString('en-US')} units.`
      : `You start with ${money(p.initialCashMinor)} in cash and ${start}.`,
    p.shortAllowed
      ? `Your position must stay between -${p.maxAbsInventory.toLocaleString('en-US')} and ${p.maxAbsInventory.toLocaleString('en-US')} units.`
      : `Your position must stay between 0 and ${p.maxAbsInventory.toLocaleString('en-US')} units; short selling is not allowed.`,
    ...(s.latencyMs === undefined
      ? []
      : [`Every order and cancel you send takes ${seconds(s.latencyMs)} of simulated time to reach the market. Until then it is listed as on its way, and the market keeps trading without it.`]),
    ...((s.eventModel.regimes ?? []).length > 1
      ? [`The price moves at different paces during the session: ${(s.eventModel.regimes ?? []).map((r) => `random steps of up to ${r.volatilityTicks} ${r.volatilityTicks === 1 ? 'tick' : 'ticks'} a second from ${minutes(r.fromMs)}`).join(', then ')}.`]
      : []),
    ...s.notes,
    s.fees.makerBps === 0 && s.fees.takerBps === 0
      ? 'Trading is free in this mode: no fees.'
      : `Fees: ${bps(s.fees.makerBps)} of the trade value when your resting quote is filled, ${bps(s.fees.takerBps)} when your order takes liquidity.`,
    `The market session lasts ${s.durationVirtualSec % 60 === 0 ? `${s.durationVirtualSec / 60} ${s.durationVirtualSec === 60 ? 'minute' : 'minutes'}` : `${s.durationVirtualSec} seconds`} of simulated time.`,
  ];
  return rules;
}
