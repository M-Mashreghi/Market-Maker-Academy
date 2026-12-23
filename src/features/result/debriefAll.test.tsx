// @vitest-environment jsdom
/**
 * Human-readable debriefs for every scenario (TASK-4.8.6): the reference run
 * of each walkthrough, rendered as the player sees it, reads as complete
 * sentences with real numbers and shows exactly the panels its scenario needs.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GAME_MODES, type GameMode } from '../play/modes';
import { rememberFinishedRun } from './finishedRuns';
import { ResultScreen } from './ResultScreen';
import { FIXTURES } from '../../test/scenarioFixtures';
import { playPolicy, type QuotePolicy } from '../../test/scenarioPolicies';

afterEach(cleanup);

describe('debriefs for every scenario', () => {
  it.each(GAME_MODES.map((m) => [m.scenario.id, m.id]))('%s (%s): the reference run reads as a complete debrief with only the panels it needs', (id, modeId) => {
    const mode = GAME_MODES.find((m) => m.id === modeId) as GameMode;
    const fixture = FIXTURES[id];
    if (fixture === undefined) throw new Error(`${id} has no fixture`);
    const r = playPolicy(mode, fixture.seed, fixture.policies[1] as QuotePolicy);
    const runId = `${modeId}-${fixture.seed}`;
    rememberFinishedRun({ runId, result: r.result, snapshot: r.snapshot, reveal: r.reveal });
    render(<ResultScreen runId={runId} />);
    const main = document.body.textContent ?? '';
    expect(main).not.toMatch(/\bNaN\b|\bundefined\b|\bInfinity\b|\[object Object\]|\bnull\b/);
    for (const panel of ['One thing to work on', 'Final account', 'How this result is measured', 'Where your profit or loss came from', "This scenario's objectives and risks"]) {
      expect(screen.getByRole('region', { name: panel }), panel).toBeInTheDocument();
    }
    for (const objective of mode.objectives) expect(main).toContain(objective);
    expect(main).toContain(`${r.result.fillCount}`);
    expect(screen.queryByRole('region', { name: 'What was hidden during the run' }) !== null).toBe(mode.scenario.revealPolicy === 'reveal_private_after_finish');
    expect(screen.queryByRole('region', { name: 'Chapter by chapter' }) !== null).toBe(mode.chapters.length > 0);
    expect(main.includes('to reach the market')).toBe(mode.latencyMs > 0);
  });
});
