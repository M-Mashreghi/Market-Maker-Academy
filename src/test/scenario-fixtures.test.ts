import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { modeForScenario, type GameMode } from '../features/play/modes';
import { ADAPTS, ADAPTS_TOURNAMENT, BALANCE_SEEDS, FIXTURES, fixtureOutcomes, IGNORES_INVENTORY, IMPROVE, JOIN, NEWS_AWARE, STEADY, POLICY_LABEL, SKEWED, STALE, TIGHT, WIDE } from './scenarioFixtures';
import { createGameAdapter } from '../app/gameAdapter';
import { createEngine, ENGINE_VERSION, isRejection } from '../core/sim';
import { startRunFromId } from '../features/play/runSetup';
import type { OrderId, PriceTicks, Quantity } from '../core/types';
import { summarizeReveal } from '../features/result/reveal';
import type { MarketSample } from '../app/adapter';
import { debriefOf, type ChapterResult } from '../features/result/debrief';
import { IDLE, playPolicy, playPolicyThroughAdapter, type PolicyOutcome } from './scenarioPolicies';

const FIXTURE = join(import.meta.dirname, 'scenario-fixtures.json');
type Pinned = Record<string, PolicyOutcome[]>;

describe('scenario seed fixtures', () => {
  const actual: Pinned = Object.fromEntries(Object.keys(FIXTURES).map((id) => [id, fixtureOutcomes(id)]));
  if (process.env.UPDATE_GOLDEN === '1') writeFileSync(FIXTURE, `${JSON.stringify(actual, null, 2)}\n`);

  it('reproduce the pinned baseline runs for every fixture seed', () => {
    const pinned = JSON.parse(readFileSync(FIXTURE, 'utf8')) as Pinned;
    expect(actual).toEqual(pinned);
  });

  it('run the quoting baselines of S01, S02 and S04 with no rejections, so feedback is about prices and not errors', () => {
    for (const id of ['S01', 'S02', 'S04']) for (const o of actual[id] ?? []) expect(o.rejections, `${id} ${o.policy}`).toEqual([]);
  });
});

describe.each(['S01', 'S02'])('balance of %s', (id) => {
  const mode = modeForScenario(id) as GameMode;
  const runs = BALANCE_SEEDS.map((seed) => ({ seed, tight: playPolicy(mode, seed, TIGHT).outcome, wide: playPolicy(mode, seed, WIDE).outcome }));

  it('gives different quotes different outcomes: the tight quote fills more on every seed', () => {
    for (const r of runs) expect(r.tight.fills, r.seed).toBeGreaterThan(r.wide.fills);
  });

  it('guarantees no profit: neither width wins on profit or loss on every seed', () => {
    expect(runs.some((r) => r.tight.pnlMinor > r.wide.pnlMinor)).toBe(true);
    expect(runs.some((r) => r.wide.pnlMinor > r.tight.pnlMinor)).toBe(true);
  });
});

describe('balance of S03 Inventory Trap', () => {
  const mode = modeForScenario('S03') as GameMode;
  const runs = BALANCE_SEEDS.map((seed) => ({ seed, ignores: playPolicy(mode, seed, IGNORES_INVENTORY).outcome, skewed: playPolicy(mode, seed, SKEWED).outcome }));

  it('pushes a quote that ignores inventory towards the limit, while the skewed quote stays within 6 units', () => {
    expect(runs.some((r) => r.ignores.rejections.includes('place_limit:POSITION_LIMIT'))).toBe(true);
    for (const r of runs) {
      expect(r.skewed.rejections, r.seed).toEqual([]);
      expect(Math.abs(r.skewed.finalPosition), r.seed).toBeLessThanOrEqual(6);
    }
  });

  it('makes the skewed quote lose less on most seeds, but not on every one', () => {
    const better = runs.filter((r) => r.skewed.pnlMinor > r.ignores.pnlMinor).length;
    expect(better).toBeGreaterThan(runs.length / 2);
  });
});

describe('instructor walkthroughs', () => {
  const money = (m: number) => `${m < 0 ? '-' : m > 0 ? '+' : ''}${(Math.abs(m) / 100).toFixed(2)}`;

  it.each(Object.entries(FIXTURES).map(([id, f]) => [id, f.seed]))('docs/scenarios/%s.md names seed %s and shows the pinned runs exactly', (id, seed) => {
    const doc = readFileSync(join(import.meta.dirname, '../../docs/scenarios', `${id}.md`), 'utf8');
    expect(doc).toContain(`seed \`${seed}\``);
    for (const o of fixtureOutcomes(id)) {
      expect(doc).toContain(`| ${POLICY_LABEL[o.policy] ?? o.policy} | ${o.fills} | ${o.boughtUnits} | ${o.soldUnits} | ${o.finalPosition} | ${money(o.pnlMinor)} |`);
    }
  });
});

describe('S04 reveal walkthrough', () => {
  it('matches the reveal of the pinned tight and wide rounds', () => {
    const mode = modeForScenario('S04') as GameMode;
    const doc = readFileSync(join(import.meta.dirname, '../../docs/scenarios/S04.md'), 'utf8');
    const signed = (n: number) => `${n < 0 ? '-' : '+'}${Math.abs(n).toFixed(1)}`;
    for (const [label, policy] of [['Tight', TIGHT], ['Wide', WIDE]] as const) {
      const reveal = playPolicy(mode, 'informedflow', policy).reveal;
      if (reveal === null) throw new Error('no reveal');
      const s = summarizeReveal(reveal);
      expect(doc).toContain(`| ${label} | ${s.informedFills} of ${reveal.myFills.length} | ${signed(s.informedEdge ?? 0)} | ${signed(s.otherEdge ?? 0)} |`);
      expect(reveal.privateNews).toEqual([{ at: 50_000, headline: 'Private upgrade' }]);
    }
  });
});


describe('inventory limits in S03 and S04', () => {
  const tryOrder = (id: string, side: 'buy' | 'sell', quantity: number) => {
    const mode = modeForScenario(id) as GameMode;
    const api = createEngine(mode.engineOptions);
    const created = api.createRun(mode.scenario, 'limits01');
    if (isRejection(created)) throw new Error(created.code);
    const started = api.start(created).state;
    const mark = api.getPlayerView(started).markTicks;
    const t = api.submitAction(started, { kind: 'place_limit', orderId: 'x' as OrderId, side, priceTicks: (side === 'buy' ? mark - 20 : mark + 20) as PriceTicks, quantity: quantity as Quantity });
    return t.rejection?.code ?? 'accepted';
  };

  it('accept orders up to the limit and refuse one unit more, on both sides', () => {
    expect([tryOrder('S03', 'buy', 12), tryOrder('S03', 'buy', 13), tryOrder('S03', 'sell', 12), tryOrder('S03', 'sell', 13)]).toEqual(['accepted', 'POSITION_LIMIT', 'accepted', 'POSITION_LIMIT']);
    expect([tryOrder('S04', 'buy', 15), tryOrder('S04', 'buy', 16), tryOrder('S04', 'sell', 10), tryOrder('S04', 'sell', 11)]).toEqual(['accepted', 'POSITION_LIMIT', 'accepted', 'INSUFFICIENT_INVENTORY']);
  });
});

describe('same engine as free play (TASK-4.4.4)', () => {
  it.each(['S05', 'S06'])('%s: a run link and the baseline harness produce the same digests for the same seed', (id) => {
    const mode = modeForScenario(id) as GameMode;
    const run = startRunFromId(`${mode.id}-sameengine1`);
    if ('error' in run) throw new Error(run.error);
    const adapter = createGameAdapter(run.api, run.state);
    adapter.advanceTo(mode.scenario.durationVirtualSec * 1_000);
    const free = adapter.finish();
    const { result } = playPolicy(mode, 'sameengine1', IDLE);
    expect(free.finalEventDigest).toBe(result.finalEventDigest);
    expect(free.finalResultDigest).toBe(result.finalResultDigest);
    expect(free.engineVersion).toBe(ENGINE_VERSION);
  });
});

describe('balance of S05 Breaking News', () => {
  const mode = modeForScenario('S05') as GameMode;
  const runs = BALANCE_SEEDS.map((seed) => ({ seed, stale: playPolicy(mode, seed, STALE), aware: playPolicy(mode, seed, NEWS_AWARE) }));
  const fillsAfterNews = (r: ReturnType<typeof playPolicy>) => r.snapshot.view.myFills.filter((f) => [40_000, 80_000].some((t) => f.at >= t && f.at < t + 10_000)).length;

  it('fills a quote that ignores the news in the 10 seconds after a headline, never one that reacts', () => {
    expect(runs.some((r) => fillsAfterNews(r.stale) > 0)).toBe(true);
    for (const r of runs) expect(fillsAfterNews(r.aware), r.seed).toBe(0);
  });

  it('makes reacting to news pay on most seeds, without a guarantee', () => {
    const better = runs.filter((r) => r.aware.outcome.pnlMinor > r.stale.outcome.pnlMinor).length;
    expect(better).toBeGreaterThan(runs.length / 2);
  });
});

describe('balance of S06 Liquidity Drought', () => {
  const drought = modeForScenario('S06') as GameMode;
  const classic = modeForScenario('S01') as GameMode;
  const averageSpread = (mode: GameMode, seed: string) => {
    const api = createEngine(mode.engineOptions);
    const created = api.createRun(mode.scenario, seed);
    if (isRejection(created)) throw new Error(created.code);
    let s = api.start(created).state;
    const spreads: number[] = [];
    for (let at = 5_000; at < 120_000; at += 5_000) {
      s = api.advanceUntil(s, at).state;
      const v = api.getPlayerView(s);
      if (v.bids[0] !== undefined && v.asks[0] !== undefined) spreads.push(v.asks[0].priceTicks - v.bids[0].priceTicks);
    }
    return spreads.reduce((n, x) => n + x, 0) / Math.max(1, spreads.length);
  };

  it('gives the same quote fewer fills than Classic on every seed, and a wider average spread', () => {
    for (const seed of BALANCE_SEEDS) {
      expect(playPolicy(drought, seed, TIGHT).outcome.fills, seed).toBeLessThan(playPolicy(classic, seed, TIGHT).outcome.fills);
    }
    const mean = (mode: GameMode) => BALANCE_SEEDS.reduce((n, seed) => n + averageSpread(mode, seed), 0) / BALANCE_SEEDS.length;
    expect(mean(drought)).toBeGreaterThan(mean(classic));
  });
});

describe('balance of S07 Rival Market Maker', () => {
  const mode = modeForScenario('S07') as GameMode;
  const runs = BALANCE_SEEDS.map((seed) => ({ seed, join: playPolicy(mode, seed, JOIN).outcome, improve: playPolicy(mode, seed, IMPROVE).outcome }));
  const losses = (seed: string, policy: typeof JOIN) => {
    const r = playPolicyThroughAdapter(mode, seed, policy);
    return debriefOf(r.snapshot, r.result, mode).queueLosses;
  };

  it('gives fills to the better price: improving on the rival fills more in total and on most seeds, not on every one', () => {
    const total = (k: 'join' | 'improve') => runs.reduce((n, r) => n + r[k].fills, 0);
    expect(total('improve')).toBeGreaterThan(total('join'));
    expect(runs.filter((r) => r.improve.fills > r.join.fills).length).toBeGreaterThan(runs.length / 2);
  });

  it('shows trades lost to queue priority when joining the rival, and they never happen at a price the player was not resting at', () => {
    const joined = BALANCE_SEEDS.map((seed) => losses(seed, JOIN));
    expect(joined.filter((l) => l.length > 0).length).toBeGreaterThan(BALANCE_SEEDS.length / 2);
    const r = playPolicyThroughAdapter(mode, 'balance1', JOIN);
    for (const l of debriefOf(r.snapshot, r.result, mode).queueLosses) {
      const accepted = r.snapshot.events[l.acceptedSeq];
      expect(accepted?.type).toBe('order_accepted');
      if (accepted?.type === 'order_accepted' && accepted.order.kind === 'limit') expect(accepted.order.priceTicks).toBe(l.priceTicks);
    }
  });

  it('the S07 walkthrough reports the queue losses of the fixture runs', () => {
    const doc = readFileSync(join(import.meta.dirname, '../../docs/scenarios/S07.md'), 'utf8');
    expect(doc).toContain(`| Joins the rival | ${losses('rivalmaker', JOIN).length} |`);
    expect(doc).toContain(`| Improves on the rival | ${losses('rivalmaker', IMPROVE).length} |`);
  });
});

describe('balance of S08 Latency Challenge', () => {
  const mode = modeForScenario('S08') as GameMode;
  const instant: GameMode = { ...mode, latencyMs: 0 };
  const headlines = [30_000, 60_000, 90_000];
  const inDelay = (r: ReturnType<typeof playPolicy>) => r.snapshot.view.myFills.filter((f) => headlines.some((t) => f.at >= t && f.at <= t + mode.latencyMs)).length;
  const runs = BALANCE_SEEDS.map((seed) => ({ seed, slow: playPolicy(mode, seed, NEWS_AWARE), fast: playPolicy(instant, seed, NEWS_AWARE) }));

  it('delays every command by exactly 2 seconds in the app and the harness', () => {
    expect(mode.latencyMs).toBe(2_000);
    for (const d of runs[0]?.slow.snapshot.delivered ?? []) expect(d.dueAt - d.sentAt).toBe(2_000);
  });

  it('fills a quote after a headline only because the cancel is late: never without the delay, on most seeds with it', () => {
    for (const r of runs) expect(inDelay(r.fast), r.seed).toBe(0);
    expect(runs.filter((r) => inDelay(r.slow) > 0).length).toBeGreaterThan(runs.length / 2);
  });

  it('shows late cancels only with the delay, and the same player does worse with it on most seeds (not all)', () => {
    for (const r of runs) expect(r.fast.outcome.rejections, r.seed).toEqual([]);
    expect(runs.filter((r) => r.slow.outcome.rejections.includes('cancel:UNKNOWN_ORDER')).length).toBeGreaterThan(runs.length / 2);
    const worse = runs.filter((r) => r.slow.outcome.pnlMinor < r.fast.outcome.pnlMinor).length;
    expect(worse).toBeGreaterThan(runs.length / 2);
    expect(worse).toBeLessThan(runs.length);
  });

  it('the S08 walkthrough reports the delay costs of the fixture runs', () => {
    const doc = readFileSync(join(import.meta.dirname, '../../docs/scenarios/S08.md'), 'utf8');
    for (const [label, policy] of [['Ignores news', STALE], ['Reacts to news', NEWS_AWARE]] as const) {
      const r = playPolicy(mode, 'slowlink', policy);
      const delay = debriefOf(r.snapshot, r.result, mode).delay;
      expect(doc).toContain(`| ${label} | ${delay?.sent} | ${delay?.fillsWhileCanceling.length} | ${delay?.lateCancels} |`);
      const fast = playPolicy(instant, 'slowlink', policy).outcome;
      expect(doc).toContain(`${fast.fills} fills and ${fast.pnlMinor < 0 ? '-' : fast.pnlMinor > 0 ? '+' : ''}${(Math.abs(fast.pnlMinor) / 100).toFixed(2)}`);
    }
  });
});

const chapterRow = (c: ChapterResult) => {
  const m = (x: number) => `${x < 0 ? '-' : x > 0 ? '+' : ''}${(Math.abs(x) / 100).toFixed(2)}`;
  return `| ${c.title} | ${c.fills} | ${c.averageMarkoutTicks === null ? 'not measured' : `${c.averageMarkoutTicks >= 0 ? '+' : ''}${c.averageMarkoutTicks.toFixed(1)}`} | ${c.largestPosition} | ${m(c.pnlMinor)} |`;
};

describe('balance of S09 Volatility Storm (regimes)', () => {
  const mode = modeForScenario('S09') as GameMode;
  const runs = BALANCE_SEEDS.map((seed) => {
    const steady = playPolicy(mode, seed, STEADY);
    const adapts = playPolicy(mode, seed, ADAPTS);
    return { seed, steady: debriefOf(steady.snapshot, steady.result, mode).chapters, adapts: debriefOf(adapts.snapshot, adapts.result, mode).chapters };
  });

  it('switches the price noise at 0:30 and 1:00, as the generated rule says', () => {
    expect(mode.rules).toContain('The price moves at different paces during the session: random steps of up to 2 ticks a second from 0:00, then random steps of up to 14 ticks a second from 0:30, then random steps of up to 2 ticks a second from 1:00.');
  });

  it('pays the same quote in the calm start on every seed, and less in the storm on most seeds', () => {
    for (const r of runs) expect(r.steady[0]?.averageMarkoutTicks ?? -1, r.seed).toBeGreaterThan(0);
    expect(runs.filter((r) => (r.steady[1]?.averageMarkoutTicks ?? 0) < (r.steady[0]?.averageMarkoutTicks ?? 0)).length).toBeGreaterThan(runs.length / 2);
  });

  it('widening in the storm always cuts storm fills, but does not win the storm on every seed (no guaranteed strategy)', () => {
    for (const r of runs) expect(r.adapts[1]?.fills ?? 99, r.seed).toBeLessThan(r.steady[1]?.fills ?? 0);
    const better = runs.filter((r) => (r.adapts[1]?.pnlMinor ?? 0) > (r.steady[1]?.pnlMinor ?? 0)).length;
    expect(better).toBeGreaterThan(0);
    expect(better).toBeLessThan(runs.length);
  });

  it('the S09 walkthrough shows the chapter results of the fixture runs', () => {
    const doc = readFileSync(join(import.meta.dirname, '../../docs/scenarios/S09.md'), 'utf8');
    for (const policy of [STEADY, ADAPTS]) {
      const r = playPolicy(mode, 'stormfront', policy);
      for (const c of debriefOf(r.snapshot, r.result, mode).chapters) expect(doc).toContain(chapterRow(c));
    }
  });
});

describe('S10 Multi-Regime Tournament aggregates chapters correctly', () => {
  const mode = modeForScenario('S10') as GameMode;

  it.each(BALANCE_SEEDS)('%s: chapters cover the session, and their fills, units and profit or loss add up to the run', (seed) => {
    for (const policy of [STEADY, ADAPTS_TOURNAMENT]) {
      const r = playPolicy(mode, seed, policy);
      const d = debriefOf(r.snapshot, r.result, mode);
      expect(d.chapters.map((c) => [c.title, c.fromMs, c.toMs])).toEqual([['Quiet market', 0, 60_000], ['Headline', 60_000, 120_000], ['Storm', 120_000, 180_000]]);
      expect(d.chapters.reduce((n, c) => n + c.pnlMinor, 0)).toBe(r.result.valuation.pnlMinor);
      expect(d.chapters.reduce((n, c) => n + c.fills, 0)).toBe(r.result.fillCount);
      expect(d.chapters.reduce((n, c) => n + c.unitsTraded, 0)).toBe(d.rows.reduce((n, x) => n + x.quantity, 0));
      expect(Math.max(...d.chapters.map((c) => c.largestPosition))).toBe(d.largestPosition);
    }
  });

  it('each chapter result is the equity change over that chapter, measured independently', () => {
    const r = playPolicy(mode, 'tournament', STEADY);
    const d = debriefOf(r.snapshot, r.result, mode);
    const equity = (at: number) => {
      const s = [...r.snapshot.samples].reverse().find((x) => x.at <= at) as MarketSample;
      return s.cashMinor + s.position * s.markTicks;
    };
    const start = equity(0);
    expect(d.chapters[0]?.pnlMinor).toBe(equity(59_999) - start);
    expect(d.chapters[1]?.pnlMinor).toBe(equity(119_999) - equity(59_999));
  });

  it('the S10 walkthrough shows the chapter results of the fixture runs', () => {
    const doc = readFileSync(join(import.meta.dirname, '../../docs/scenarios/S10.md'), 'utf8');
    for (const policy of [STEADY, ADAPTS_TOURNAMENT]) {
      const r = playPolicy(mode, 'tournament', policy);
      for (const c of debriefOf(r.snapshot, r.result, mode).chapters) expect(doc).toContain(chapterRow(c));
    }
  });
});

