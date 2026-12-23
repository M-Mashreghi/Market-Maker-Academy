/**
 * Reference signatures for S01-S10 (TASK-4.8): each scenario file is pinned
 * by version and content hash, with no-action and reference-policy traces on
 * two baseline seeds. Changing a scenario file without bumping its version, or
 * bumping it without regenerating, fails here. Regenerate deliberately with
 * `UPDATE_GOLDEN=1 npx vitest run src/test/scenario-signatures.test.ts`.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHIPPED_SCENARIOS } from '../content/scenarioRegistry';
import { createEngine, ENGINE_VERSION, inspectRun, isRejection, revealRun } from '../core/sim';
import type { DomainEvent, OrderId, PriceTicks, Quantity, RunState } from '../core/types';
import { GAME_MODES, type GameMode } from '../features/play/modes';
import { FIXTURES, qaSeeds } from './scenarioFixtures';
import { IDLE, playPolicy, type QuotePolicy } from './scenarioPolicies';

const FILE = join(import.meta.dirname, 'scenario-signatures.json');

/** Canonical JSON: keys sorted at every level, so formatting never changes the hash. */
const canonical = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(canonical).join(',')}]` : v !== null && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`).join(',')}}` : JSON.stringify(v);
export const contentHash = (scenario: unknown) => createHash('sha256').update(canonical(scenario)).digest('hex');

const countByType = (events: readonly DomainEvent[]) => {
  const counts: Record<string, number> = {};
  for (const e of events) counts[e.type] = (counts[e.type] ?? 0) + 1;
  return Object.fromEntries(Object.entries(counts).sort(([a], [b]) => a.localeCompare(b, 'en')));
};

/** The reference policy of a scenario: the second policy of its walkthrough fixture. */
const referencePolicy = (id: string): QuotePolicy => FIXTURES[id]?.policies[1] as QuotePolicy;
const baselineSeeds = (id: string) => qaSeeds(id).slice(0, 2);

function trace(mode: GameMode, seed: string, policy: QuotePolicy) {
  const { result, snapshot } = playPolicy(mode, seed, policy);
  return { policy: policy.name, finalEventDigest: result.finalEventDigest, finalResultDigest: result.finalResultDigest, fills: result.fillCount, pnlMinor: result.valuation.pnlMinor as number, playerVisibleEvents: countByType(snapshot.events) };
}

const signatures = Object.fromEntries(
  GAME_MODES.map((m) => {
    const file = SHIPPED_SCENARIOS.scenarios.find((s) => s.id === m.scenario.id);
    return [
      m.scenario.id,
      {
        version: m.scenario.version,
        engineVersion: ENGINE_VERSION,
        contentHash: contentHash(file),
        seeds: baselineSeeds(m.scenario.id).map((seed) => ({ seed, noAction: trace(m, seed, IDLE), reference: trace(m, seed, referencePolicy(m.scenario.id)) })),
      },
    ];
  }),
);
type Signatures = typeof signatures;
if (process.env.UPDATE_GOLDEN === '1') writeFileSync(FILE, `${JSON.stringify(signatures, null, 2)}\n`);
const pinned = JSON.parse(readFileSync(FILE, 'utf8')) as Signatures;

/** Drive the engine directly (no adapter), so the full event log, hidden events included, can be inspected. */
function engineRun(mode: GameMode, seed: string, quoting: boolean): RunState {
  const api = createEngine(mode.engineOptions);
  const created = api.createRun(mode.scenario, seed);
  if (isRejection(created)) throw new Error(created.code);
  let s = api.start(created).state;
  const end = mode.scenario.durationVirtualSec * 1_000;
  for (let at = 1_000, n = 0; quoting && at < end; at += 5_000, n += 1) {
    s = api.advanceUntil(s, at).state;
    const view = api.getPlayerView(s);
    for (const o of view.myOrders) s = api.submitAction(s, { kind: 'cancel', orderId: o.id }).state;
    const mark = view.markTicks as number;
    s = api.submitAction(s, { kind: 'place_limit', orderId: `b${n}` as OrderId, side: 'buy', priceTicks: (mark - 1) as PriceTicks, quantity: 3 as Quantity }).state;
    s = api.submitAction(s, { kind: 'place_limit', orderId: `a${n}` as OrderId, side: 'sell', priceTicks: (mark + 1) as PriceTicks, quantity: 3 as Quantity }).state;
  }
  return api.advanceUntil(s, end).state;
}

describe('reference signatures (TASK-4.8.1, 4.8.2)', () => {
  it('cover all ten scenarios with two baseline seeds, a no-action trace and a reference-policy trace each', () => {
    expect(Object.keys(signatures).sort()).toEqual(['S01', 'S02', 'S03', 'S04', 'S05', 'S06', 'S07', 'S08', 'S09', 'S10']);
    for (const sig of Object.values(signatures)) {
      expect(sig.seeds).toHaveLength(2);
      for (const s of sig.seeds) {
        expect(s.noAction.fills).toBe(0);
        expect(s.reference.fills).toBeGreaterThan(0);
        expect(s.noAction.playerVisibleEvents.run_finished).toBe(1);
      }
    }
  });

  it.each(GAME_MODES.map((m) => m.scenario.id))('%s matches its pinned version, content hash and traces', (id) => {
    const now = signatures[id];
    const then = pinned[id];
    if (then === undefined || now === undefined) throw new Error(`${id} has no pinned signature: regenerate the signatures`);
    if (now.contentHash !== then.contentHash && now.version === then.version) {
      throw new Error(`${id} changed but its version is still ${now.version}: bump the scenario version, then regenerate the golden files`);
    }
    expect(now).toEqual(then);
  });

  it('a change to a scenario changes its hash and its no-action trace, so golden fixtures cannot silently survive it', () => {
    const mode = GAME_MODES.find((m) => m.scenario.id === 'S01') as GameMode;
    const file = SHIPPED_SCENARIOS.scenarios.find((s) => s.id === 'S01');
    const busier: GameMode = { ...mode, scenario: { ...mode.scenario, eventModel: { ...mode.scenario.eventModel, activityPerMinute: mode.scenario.eventModel.activityPerMinute + 1 } } };
    expect(contentHash({ ...file, eventModel: busier.scenario.eventModel })).not.toBe(pinned.S01?.contentHash);
    expect(trace(busier, 'firstquote', IDLE).finalEventDigest).not.toBe(pinned.S01?.seeds[0]?.noAction.finalEventDigest);
    // Reformatting the file (key order) does not change the hash.
    const reversed = (v: unknown): unknown =>
      Array.isArray(v) ? v.map(reversed) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reversed(x)])) : v;
    expect(Object.keys(reversed(file) as object)[0]).not.toBe(Object.keys(file ?? {})[0]);
    expect(contentHash(reversed(file))).toBe(contentHash(file));
  });
});

describe('hidden-signal reveal boundaries (TASK-4.8.3)', () => {
  it.each(GAME_MODES.map((m) => m.scenario.id))('%s: no reveal while running; after the end only a reveal policy allows one', (id) => {
    const mode = GAME_MODES.find((m) => m.scenario.id === id) as GameMode;
    const api = createEngine(mode.engineOptions);
    const created = api.createRun(mode.scenario, 'revealaudit');
    if (isRejection(created)) throw new Error(created.code);
    const running = api.advanceUntil(api.start(created).state, 30_000).state;
    expect(revealRun(running)).toMatchObject({ code: 'REVEAL_NOT_ALLOWED' });
    const finished = api.advanceUntil(running, mode.scenario.durationVirtualSec * 1_000).state;
    const reveal = revealRun(finished);
    if (mode.scenario.revealPolicy === 'reveal_private_after_finish') expect(isRejection(reveal)).toBe(false);
    else expect(reveal).toMatchObject({ code: 'REVEAL_NOT_ALLOWED' });
  });
});

describe('fair comparison of exogenous events (TASK-4.8.4)', () => {
  const exogenous = (state: RunState) =>
    inspectRun(state).events.flatMap((e) => (e.type === 'fair_value_update' ? [`${e.at} fv ${e.fairValueTicks}`] : e.type === 'news' ? [`${e.at} news ${e.headline}`] : []));

  it.each(GAME_MODES.map((m) => m.scenario.id))('%s: the same seed gives the same fair value path and news whatever the player does; the run record names everything needed to compare', (id) => {
    const mode = GAME_MODES.find((m) => m.scenario.id === id) as GameMode;
    const seed = qaSeeds(id)[0] as string;
    const idle = engineRun(mode, seed, false);
    const active = engineRun(mode, seed, true);
    expect(exogenous(active)).toEqual(exogenous(idle));
    expect(exogenous(idle).length).toBeGreaterThan(0);
    // Different seeds give a different market.
    expect(exogenous(engineRun(mode, qaSeeds(id)[1] as string, false))).not.toEqual(exogenous(idle));
    const api = createEngine(mode.engineOptions);
    const result = api.finish(active);
    expect(result).toMatchObject({ scenarioId: id, scenarioVersion: mode.scenario.version, engineVersion: ENGINE_VERSION, seed });
  });
});

describe('event count and duration risks (TASK-4.8.5)', () => {
  it('stays far below the replay limits in every shipped scenario, even for a player who re-quotes every 5 seconds', () => {
    const rows = GAME_MODES.map((m) => {
      const events = inspectRun(engineRun(m, qaSeeds(m.scenario.id)[0] as string, true)).events.length;
      return { id: m.scenario.id, events, perSecond: events / m.scenario.durationVirtualSec };
    });
    for (const r of rows) {
      expect(r.events, r.id).toBeLessThan(20_000);
      expect(r.perSecond, r.id).toBeLessThan(60);
    }
  });

  it('a scenario at the content limits (30 minutes, 50 agents, 300 arrivals a minute) still completes with a bounded event log', () => {
    const base = GAME_MODES.find((m) => m.scenario.id === 'S01') as GameMode;
    const huge: GameMode = {
      ...base,
      scenario: { ...base.scenario, durationVirtualSec: 1_800, agents: [{ type: 'noise_taker', count: 40 }, { type: 'uninformed_maker', count: 10 }], eventModel: { ...base.scenario.eventModel, activityPerMinute: 300 } },
    };
    const state = engineRun(huge, 'stresstest', false);
    const run = inspectRun(state);
    expect(run.status).toBe('finished');
    expect(run.fault).toBeNull();
    expect(run.events.length).toBeLessThan(500_000);
  });
});
