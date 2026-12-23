import { describe, expect, it } from 'vitest';
import template from '../../docs/templates/scenario-template.json';
import s01 from '../../content/scenarios/scenario-S01.json';
import s04 from '../../content/scenarios/scenario-S04.json';
import s05 from '../../content/scenarios/scenario-S05.json';
import s09 from '../../content/scenarios/scenario-S09.json';
import s10 from '../../content/scenarios/scenario-S10.json';
import { SHIPPED_ACADEMY } from './content';
import { buildScenarioRegistry, SHIPPED_SCENARIOS } from './scenarioRegistry';
import { engineOptions, engineScenario, scenarioRules, validateScenarioFile, type ScenarioFile } from './scenarios';

const clone = <T>(v: T): T => structuredClone(v);
const problems = (raw: unknown) => {
  const r = validateScenarioFile(raw);
  return r.ok ? [] : r.problems;
};

describe('scenario files', () => {
  it('ship S01 to S10 valid, with no registry problems', () => {
    expect(SHIPPED_SCENARIOS.problems).toEqual([]);
    expect(SHIPPED_SCENARIOS.scenarios.map((s) => [s.id, s.modeId])).toEqual([['S01', 'classic'], ['S02', 'tightwide'], ['S03', 'inventory'], ['S04', 'informed'], ['S05', 'news'], ['S06', 'drought'], ['S07', 'rival'], ['S08', 'latency'], ['S09', 'storm'], ['S10', 'tournament']]);
  });

  it('give the engine exactly the schema v1 fields, and fees and shocks only when present', () => {
    const s = s04 as unknown as ScenarioFile;
    expect(Object.keys(engineScenario(s)).sort()).toEqual(['agents', 'asset', 'difficulty', 'durationVirtualSec', 'eventModel', 'id', 'portfolio', 'revealPolicy', 'schemaVersion', 'scoring', 'title', 'version']);
    expect(engineScenario(s).schemaVersion).toBe(1);
    expect(engineOptions(s)).toEqual({ shocks: s04.shocks });
    expect(engineOptions(s01 as unknown as ScenarioFile)).toEqual({});
    expect(engineOptions({ ...(s01 as unknown as ScenarioFile), fees: { makerBps: 0, takerBps: 5 } })).toEqual({ fees: { makerBps: 0, takerBps: 5 } });
  });

  it('generate rules from the numbers', () => {
    expect(scenarioRules(s01 as unknown as ScenarioFile)).toEqual([
      'You start with $10,000.00 in cash and 10 units of SYNTH-USD.',
      'Your position must stay between 0 and 25 units; short selling is not allowed.',
      'Orders that would break the limit, or need more cash or units than you have free, are rejected with the reason.',
      'Trading is free in this mode: no fees.',
      'The market session lasts 2 minutes of simulated time.',
    ]);
    expect(scenarioRules(s09 as unknown as ScenarioFile).slice(0, 2)).toEqual(['You start with $10,000.00 in cash and no units; short selling is allowed down to -15 units.', 'Your position must stay between -15 and 15 units.']);
    const paid = { ...(s01 as unknown as ScenarioFile), fees: { makerBps: 2, takerBps: 10 }, durationVirtualSec: 60, notes: [] };
    expect(scenarioRules(paid).slice(2)).toEqual(['Fees: 0.02% of the trade value when your resting quote is filled, 0.1% when your order takes liquidity.', 'The market session lasts 1 minute of simulated time.']);
  });
});

describe('malformed scenarios give actionable errors', () => {
  it('names the field, the rule and the value', () => {
    expect(problems({ ...clone(s01), schemaVersion: 1 })).toContain('$.schemaVersion: this app reads scenario files of schema version 2, found 1');
    expect(problems({ ...clone(s01), modeId: 'Classic-1' })).toEqual(['$.modeId: "Classic-1" does not match ^[a-z][a-z0-9]{2,15}$']);
    expect(problems({ ...clone(s01), durationVirtualSec: 5 })).toEqual(['$.durationVirtualSec: expected an integer from 10 to 1800, found 5']);
    expect(problems({ ...clone(s01), extra: 1 })).toEqual(['$: unexpected property "extra"']);
    expect(problems({ ...clone(s01), fees: { makerBps: -1, takerBps: 0 } })).toEqual(['$.fees.makerBps: expected an integer from 0 to 100, found -1']);
    expect(problems({ ...clone(s01), portfolio: { ...s01.portfolio, initialInventory: 26 } })).toEqual(['$.portfolio.initialInventory: 26 exceeds maxAbsInventory 25']);
  });

  it('enforces the same hidden-information, timing, price and agent rules as the Python validator', () => {
    expect(problems({ ...clone(s04), summary: 'Watch for the Private upgrade that arrives later in the session.' })).toContain('$: public text mentions the private headline "Private upgrade"');
    expect(problems({ ...clone(s04), revealPolicy: 'public_only' })).toContain('$.revealPolicy: a scenario with private shocks must reveal them after the run (reveal_private_after_finish)');
    expect(problems({ ...clone(s04), agents: s04.agents.filter((a) => a.type !== 'informed_trader') })).toContain('$.shocks: a private shock needs an informed_trader to act on it; otherwise nothing in the market reflects it');
    expect(problems({ ...clone(s04), difficulty: 'beginner' })).toContain('$.difficulty: beginner scenarios have no informed traders or private information');
    expect(problems({ ...clone(s09), shocks: [{ ...s09.shocks[0], atMs: 90_000 }] })).toContain('$.shocks[0].atMs: the shock at 90000 ms is not before the end of the session (90000 ms)');
    expect(problems({ ...clone(s09), shocks: [{ ...s09.shocks[0], deltaTicks: -9_950 }] }).some((p) => p.includes('the price could fall to zero'))).toBe(true);
    expect(problems({ ...clone(s09), agents: [{ type: 'uninformed_maker', count: 2 }] })).toContain('$.agents: needs a noise_taker or informed_trader: without takers nobody ever trades with the player');
    expect(problems({ ...clone(s09), skillTags: ['risk', 'risk'] })).toContain('$.skillTags: duplicate skill tag');
  });
});

describe('checkpoints and agent overrides', () => {
  it('accept the shipped checkpoints and refuse badly placed or revealing ones', () => {
    expect(problems(clone(s05))).toEqual([]);
    const at = (atMs: number) => ({ ...clone(s05), checkpoints: [{ atMs, title: 'Look here', text: 'Something to review at this point.' }] });
    expect(problems(at(45_000))).toEqual(['$.checkpoints[0].atMs: checkpoints fall on round boundaries (multiples of 10000 ms), found 45000']);
    expect(problems(at(120_000))).toEqual(['$.checkpoints[0].atMs: 120000 ms is not before the end of the session']);
    expect(problems({ ...clone(s05), checkpoints: [s05.checkpoints[1], s05.checkpoints[0]] })).toEqual(['$.checkpoints[1].atMs: checkpoints must be in time order, one per round boundary']);
    const informed = { ...clone(s04), checkpoints: [{ atMs: 50_000, title: 'Look here', text: 'Something to review at this point.' }] };
    expect(problems(informed)).toEqual(['$.checkpoints[0].atMs: a checkpoint within 10 seconds after a private shock would reveal when it happened']);
    const leaky = { ...clone(s04), checkpoints: [{ atMs: 20_000, title: 'Private upgrade', text: 'Something to review at this point.' }] };
    expect(problems(leaky)).toContain('$: public text mentions the private headline "Private upgrade"');
  });

  it('allow a spread only for market makers', () => {
    expect(problems({ ...clone(s01), agents: [{ type: 'noise_taker', count: 2, halfSpreadTicks: 3 }] })).toEqual(['$.agents[0].halfSpreadTicks: only market makers quote a spread']);
    expect(problems({ ...clone(s01), agents: [{ type: 'noise_taker', count: 2 }, { type: 'uninformed_maker', count: 1, halfSpreadTicks: 51 }] })).toEqual(['$.agents[1].halfSpreadTicks: expected an integer from 1 to 50, found 51']);
  });
});

describe('regimes, chapters and prerequisite lessons (TASK-4.6)', () => {
  it('accept the shipped files and refuse badly formed regimes and chapters', () => {
    expect(problems(clone(s09))).toEqual([]);
    expect(problems(clone(s10))).toEqual([]);
    const withRegimes = (regimes: unknown) => ({ ...clone(s09), eventModel: { ...s09.eventModel, regimes } });
    expect(problems(withRegimes([{ fromMs: 0, volatilityTicks: 5 }]))).toEqual(['$.eventModel.regimes[0]: the first regime starts at 0 ms with the scenario volatilityTicks']);
    expect(problems(withRegimes([{ fromMs: 0, volatilityTicks: 2 }, { fromMs: 30_500, volatilityTicks: 9 }]))).toEqual(['$.eventModel.regimes[1].fromMs: regimes switch on whole seconds, found 30500']);
    expect(problems(withRegimes([{ fromMs: 0, volatilityTicks: 2 }, { fromMs: 30_000, volatilityTicks: 1_000 }]))).toContain('$.shocks: the price could fall to zero: the lowest shock level 9940 leaves less than 10 x volatilityTicks (10000) above 1 tick');
    const withChapters = (chapters: unknown) => ({ ...clone(s09), chapters });
    expect(problems(withChapters([{ fromMs: 10_000, title: 'Late start' }, { fromMs: 30_000, title: 'Storm' }]))).toEqual(['$.chapters[0].fromMs: the first chapter starts at 0 ms']);
    expect(problems(withChapters([{ fromMs: 0, title: 'Start' }, { fromMs: 35_000, title: 'Storm' }]))).toEqual(['$.chapters[1].fromMs: chapters start on round boundaries (multiples of 10000 ms), found 35000']);
    expect(problems(withChapters([{ fromMs: 0, title: 'Start' }]))).toEqual(['$.chapters: expected 2 to 6 items, found 1']);
    expect(problems({ ...clone(s09), prerequisiteLessons: ['L14', 'L14'] })).toEqual(['$.prerequisiteLessons: lessons are listed once each']);
  });

  it('names only lessons that exist, for every shipped scenario', () => {
    if (!SHIPPED_ACADEMY.ok) throw new Error(SHIPPED_ACADEMY.problems.join());
    const ids = new Set(SHIPPED_ACADEMY.value.lessons.map((l) => l.id));
    for (const s of SHIPPED_SCENARIOS.scenarios) {
      expect(s.prerequisiteLessons?.length ?? 0, s.id).toBeGreaterThan(0);
      for (const id of s.prerequisiteLessons ?? []) expect(ids.has(id), `${s.id} ${id}`).toBe(true);
    }
  });
});

describe('registry', () => {
  it('adds a scenario from one more file, with no engine change', () => {
    const extra = { ...clone(s01), id: 'S02', modeId: 'tightwide', title: 'Tight or Wide?' };
    const r = buildScenarioRegistry({ 'a/scenario-S01.json': s01, 'a/scenario-S02.json': extra });
    expect(r.problems).toEqual([]);
    expect(r.scenarios.map((s) => s.modeId)).toEqual(['classic', 'tightwide']);
  });

  it('leaves out invalid, misnamed and duplicate files and says why', () => {
    const r = buildScenarioRegistry({
      'a/scenario-S01.json': s01,
      'a/scenario-S03.json': { ...clone(s01), id: 'S02', modeId: 'other' },
      'a/scenario-S04.json': { ...clone(s04), modeId: 'classic' },
      'a/scenario-S05.json': { ...clone(s01), id: 'S05', durationVirtualSec: 1 },
    });
    expect(r.scenarios.map((s) => s.id)).toEqual(['S01']);
    expect(r.problems).toEqual([
      'scenario-S03.json: the file name must be scenario-S02.json',
      'scenario-S04.json: modeId "classic" is already used by another scenario',
      'scenario-S05.json: $.durationVirtualSec: expected an integer from 10 to 1800, found 1',
    ]);
  });
});

describe('contributor template (TASK-4.7.5)', () => {
  it('is a complete valid scenario file that the app could play', () => {
    expect(problems(clone(template))).toEqual([]);
    const registry = buildScenarioRegistry({ '../../content/scenarios/scenario-S99.json': template });
    expect(registry.problems).toEqual([]);
    expect(registry.scenarios.map((s) => s.id)).toEqual(['S99']);
  });
});
