import { describe, expect, it } from 'vitest';
import template from '../../../content/templates/community-scenario.json';
import { playPolicy } from '../../app/referencePolicies';
import { findMode, GAME_MODES, registerCommunityMode } from '../play/modes';
import { parseRunId } from '../play/runSetup';
import { COMMUNITY_LIMITS, MAX_SCENARIO_BYTES, parseScenarioImport, reviewFacts } from './scenarioImport';

const text = (patch: Record<string, unknown> = {}) => JSON.stringify({ ...template, ...patch });
const why = (t: string) => {
  const p = parseScenarioImport(t);
  return p.ok ? 'ok' : p.problems.join(' | ');
};

describe('community scenario import (TASK-7.4)', () => {
  it('accepts the published template, which plays like any scenario once confirmed (7.4.1, 7.4.5)', () => {
    const p = parseScenarioImport(text());
    if (!p.ok) throw new Error(p.problems.join('\n'));
    expect(p.mode.id).toBe('mymarket');
    expect(findMode('mymarket')).toBeUndefined();
    registerCommunityMode(p.mode);
    expect(parseRunId('mymarket-abcd1234')).toMatchObject({ ok: true });
    const played = playPolicy(p.mode, 'abcd1234', { name: 'p', halfSpreadTicks: 3, size: 1, requoteEverySec: 10 });
    expect(played.result.scenarioId).toBe('S90');
    expect(played.result.endedAtMs).toBe(template.durationVirtualSec * 1_000);
    expect(() => registerCommunityMode({ ...p.mode, id: 'classic' })).toThrow(/cannot replace a shipped one/);
  });

  it('refuses oversize, deep, imprecise and invalid files before trusting anything (7.4.2)', () => {
    expect(why(' '.repeat(MAX_SCENARIO_BYTES + 1))).toMatch(/larger than 32 KB/);
    expect(why(text({ notes: [`${'é'.repeat(17_000)}`] }))).toMatch(/larger than 32 KB/);
    expect(why(text({ notes: [[[[[['deep']]]]]] }))).toMatch(/nested more than 6 levels/);
    expect(why(text({ durationVirtualSec: 120.00000000000001 }))).toMatch(/more digits/);
    expect(why('{"schemaVersion": 2,')).toBe('The file is not valid JSON.');
    expect(why(text({ schemaVersion: 1 }))).toMatch(/schema version 2/);
    expect(why(text({ agents: [{ type: 'whale', count: 1 }] }))).toMatch(/agents\[0\]\.type/);
    expect(why(text({ extra: true }))).toMatch(/unexpected property "extra"|extra/);
  });

  it('applies stricter community limits on length, agents, activity and volatility (7.4.2)', () => {
    expect(why(text({ durationVirtualSec: COMMUNITY_LIMITS.maxDurationSec + 60 }))).toMatch(/at most 300 seconds/);
    expect(why(text({ agents: [{ type: 'noise_taker', count: 18 }, { type: 'uninformed_maker', count: 3 }] }))).toMatch(/at most 20 agents in total, found 21/);
    expect(why(text({ eventModel: { type: 'calm', activityPerMinute: 121, volatilityTicks: 5 } }))).toMatch(/activityPerMinute: at most 120/);
    expect(why(text({ eventModel: { type: 'calm', activityPerMinute: 20, volatilityTicks: 5, regimes: [{ fromMs: 0, volatilityTicks: 5 }, { fromMs: 60_000, volatilityTicks: 201 }] } }))).toMatch(/volatility of at most 200/);
  });

  it('refuses links, scripts and markup anywhere in the file, keys included (7.4.3)', () => {
    for (const bad of ['see https://example.invalid now', 'visit www.example.invalid', 'javascript:alert(1)', 'data:text/html,x', '<script>x</script>', 'a > b']) {
      expect(why(text({ summary: `A market. ${bad}` }))).toMatch(/\$\.summary: text may not contain links, scripts or markup/);
    }
    expect(why(text({ notes: ['ftp://x.invalid'] }))).toMatch(/\$\.notes\[0\]/);
    expect(why(JSON.stringify({ ...template, ['https://x']: 1 }))).toMatch(/\(key\): text may not contain links/);
  });

  it('refuses clashes with shipped scenarios and unknown lessons', () => {
    expect(why(text({ id: 'S01' }))).toMatch(/S01 is a shipped scenario/);
    expect(why(text({ modeId: 'classic' }))).toMatch(/"classic" is a shipped mode/);
    expect(why(text({ modeId: 'my2market' }))).toMatch(/lower-case letters only/);
    expect(why(text({ prerequisiteLessons: ['L99'] }))).toMatch(/lesson L99 does not exist/);
  });

  it('reviews with public numbers only: hidden headlines are counted, not shown (7.4.4)', () => {
    const hidden = { id: 'secret', atMs: 90_000, deltaTicks: -20, headline: 'Only insiders know this.', visibility: 'private' };
    const p = parseScenarioImport(text({ shocks: [...template.shocks, hidden], revealPolicy: 'reveal_private_after_finish', difficulty: 'intermediate', agents: [...template.agents, { type: 'informed_trader', count: 1 }] }));
    if (!p.ok) throw new Error(p.problems.join('\n'));
    const facts = reviewFacts(p.scenario).join(' ');
    expect(facts).toMatch(/1 public and 1 hidden price shocks/);
    expect(facts).not.toContain('Only insiders know this.');
    expect(GAME_MODES.some((m) => m.id === 'mymarket')).toBe(false);
  });
});
