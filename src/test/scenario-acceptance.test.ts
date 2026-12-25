/**
 * Scenario acceptance matrix (TASK-4.7): every registered scenario played by
 * a scripted conservative and aggressive player on eleven seeds, through the
 * game adapter. The matrix in docs/SCENARIO_ACCEPTANCE.md is generated from
 * these runs and checked here; regenerate with
 * `UPDATE_GOLDEN=1 npx vitest run src/test/scenario-acceptance.test.ts`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGameAdapter } from '../app/gameAdapter';
import { DIFFICULTY_LABEL, GAME_MODES, type GameMode } from '../features/play/modes';
import { startRunFromId } from '../features/play/runSetup';
import { BALANCE_SEEDS, FIXTURES, qaSeeds } from './scenarioFixtures';
import { playPolicy, type QuotePolicy } from './scenarioPolicies';

export const CONSERVATIVE: QuotePolicy = { name: 'conservative', halfSpreadTicks: 6, size: 1, requoteEverySec: 10, inventoryBand: 4, newsPauseSec: 10 };
export const AGGRESSIVE: QuotePolicy = { name: 'aggressive', halfSpreadTicks: 1, size: 3, requoteEverySec: 5 };

const FILE = join(import.meta.dirname, 'scenario-acceptance.json');
const DOC = join(import.meta.dirname, '../../docs/SCENARIO_ACCEPTANCE.md');
const BEGIN = '<!-- acceptance:begin -->';
const END = '<!-- acceptance:end -->';

interface Row {
  readonly scenarioId: string;
  readonly policy: string;
  readonly seeds: number;
  readonly completed: number;
  readonly fills: readonly [number, number];
  readonly pnlMinor: readonly [number, number];
  readonly profitableSeeds: number;
  readonly largestPosition: number;
  readonly limit: number;
  readonly rejected: number;
  readonly rejectionCodes: readonly string[];
}

const seedsFor = (m: GameMode) => [...BALANCE_SEEDS, ...qaSeeds(m.scenario.id)];

function rowFor(m: GameMode, policy: QuotePolicy): Row {
  const runs = seedsFor(m).map((seed) => playPolicy(m, seed, policy));
  const fills = runs.map((r) => r.outcome.fills);
  const pnl = runs.map((r) => r.outcome.pnlMinor);
  const codes = runs.flatMap((r) => r.outcome.rejections.map((x) => x.split(':')[1] ?? x));
  return {
    scenarioId: m.scenario.id,
    policy: policy.name,
    seeds: runs.length,
    completed: runs.filter((r) => r.snapshot.view.status === 'finished' && r.result.endedAtMs === m.scenario.durationVirtualSec * 1_000).length,
    fills: [Math.min(...fills), Math.max(...fills)],
    pnlMinor: [Math.min(...pnl), Math.max(...pnl)],
    profitableSeeds: pnl.filter((x) => x > 0).length,
    largestPosition: Math.max(...runs.flatMap((r) => r.snapshot.samples.map((s) => Math.abs(s.position)))),
    limit: m.scenario.portfolio.maxAbsInventory,
    rejected: codes.length,
    rejectionCodes: [...new Set(codes)].sort(),
  };
}

const money = (m: number) => `${m < 0 ? '-' : m > 0 ? '+' : ''}${(Math.abs(m) / 100).toFixed(2)}`;

export function acceptanceMarkdown(rows: readonly Row[]): string {
  const head = ['| Scenario | Difficulty | Player | Seeds completed | Fills | Profit or loss | Seeds with a profit | Largest position / limit | Orders rejected (reasons) |', '|---|---|---|---|---|---|---|---|---|'];
  const body = rows.map((r) => {
    const m = GAME_MODES.find((x) => x.scenario.id === r.scenarioId) as GameMode;
    return `| ${r.scenarioId} ${m.title} | ${DIFFICULTY_LABEL[m.difficulty]} | ${r.policy} | ${r.completed} of ${r.seeds} | ${r.fills[0]} to ${r.fills[1]} | ${money(r.pnlMinor[0])} to ${money(r.pnlMinor[1])} | ${r.profitableSeeds} of ${r.seeds} | ${r.largestPosition} / ${r.limit} | ${r.rejected}${r.rejectionCodes.length > 0 ? ` (${r.rejectionCodes.join(', ')})` : ''} |`;
  });
  return [...head, ...body].join('\n');
}

describe('scenario acceptance matrix', () => {
  const rows = GAME_MODES.flatMap((m) => [rowFor(m, CONSERVATIVE), rowFor(m, AGGRESSIVE)]);
  const markdown = acceptanceMarkdown(rows);
  if (process.env.UPDATE_GOLDEN === '1') {
    writeFileSync(FILE, `${JSON.stringify(rows, null, 2)}\n`);
    // Line endings depend on the checkout (CRLF on Windows with core.autocrlf); compare the text.
    const doc = readFileSync(DOC, 'utf8').replace(/\r\n/g, '\n');
    writeFileSync(DOC, `${doc.slice(0, doc.indexOf(BEGIN) + BEGIN.length)}\n${markdown}\n${doc.slice(doc.indexOf(END))}`);
  }

  it('reproduces the pinned matrix, and docs/SCENARIO_ACCEPTANCE.md shows it exactly', () => {
    expect(rows).toEqual(JSON.parse(readFileSync(FILE, 'utf8')) as Row[]);
    // Line endings depend on the checkout (CRLF on Windows with core.autocrlf); compare the text.
    const doc = readFileSync(DOC, 'utf8').replace(/\r\n/g, '\n');
    expect(doc.slice(doc.indexOf(BEGIN) + BEGIN.length, doc.indexOf(END)).trim()).toBe(markdown);
  });

  it('completes every scenario on every seed for both players, and never lets a position pass its limit', () => {
    expect(new Set(rows.map((r) => r.scenarioId)).size).toBe(10);
    for (const r of rows) {
      expect(r.completed, `${r.scenarioId} ${r.policy}`).toBe(r.seeds);
      expect(r.largestPosition, `${r.scenarioId} ${r.policy}`).toBeLessThanOrEqual(r.limit);
      expect(r.fills[1], `${r.scenarioId} ${r.policy}`).toBeGreaterThan(0);
    }
  });

  it('guarantees no profit: in every scenario each scripted player loses money on at least one seed', () => {
    for (const r of rows) expect(r.profitableSeeds, `${r.scenarioId} ${r.policy}`).toBeLessThan(r.seeds);
  });

  it('every scenario has a reference playthrough: pinned fixture runs and an instructor walkthrough', () => {
    for (const m of GAME_MODES) {
      expect(FIXTURES[m.scenario.id]?.policies.length ?? 0, m.scenario.id).toBeGreaterThanOrEqual(2);
      expect(existsSync(join(import.meta.dirname, '../../docs/scenarios', `${m.scenario.id}.md`)), m.scenario.id).toBe(true);
    }
  });
});

describe('hidden inputs stay hidden until the debrief', () => {
  it.each(GAME_MODES.map((m) => [m.scenario.id, m.id]))('%s (%s): no private headline or fair value reaches the player before the end, and the reveal follows the scenario policy', (_id, modeId) => {
    const mode = GAME_MODES.find((m) => m.id === modeId) as GameMode;
    const privateHeadlines = (mode.engineOptions.shocks ?? []).filter((s) => s.visibility === 'private').map((s) => s.headline);
    const seed = qaSeeds(mode.scenario.id)[1] as string;
    const run = startRunFromId(`${mode.id}-${seed}`);
    if ('error' in run) throw new Error(run.error);
    const adapter = createGameAdapter(run.api, run.state, { latencyMs: mode.latencyMs });
    const durationMs = mode.scenario.durationVirtualSec * 1_000;
    for (let at = 1_000; at < durationMs; at += 1_000) {
      adapter.advanceTo(at);
      const seen = JSON.stringify(adapter.getView());
      expect(seen).not.toMatch(/fairValue/i);
      for (const h of privateHeadlines) expect(seen).not.toContain(h);
      expect(adapter.reveal()).toBeNull();
    }
    adapter.advanceTo(durationMs);
    const all = JSON.stringify(adapter.getSnapshot().events);
    for (const h of privateHeadlines) expect(all).not.toContain(h);
    expect(all).not.toMatch(/fair_value_update/);
    const reveal = adapter.reveal();
    if (mode.scenario.revealPolicy === 'reveal_private_after_finish') {
      expect(reveal?.privateNews.map((n) => n.headline)).toEqual(privateHeadlines);
      expect(reveal?.fairValue.length ?? 0).toBeGreaterThan(0);
    } else {
      expect(reveal).toBeNull();
    }
  });
});
