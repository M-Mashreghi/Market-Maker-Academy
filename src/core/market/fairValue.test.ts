import { describe, expect, it } from 'vitest';
import scenarioS01 from '../../../examples/scenario-S01.json';
import { unwrap } from '../domain/result';
import { createPrng, deriveStream } from '../engine/prng';
import {
  fairValueAt,
  fairValueConfigFromScenario,
  generateFairValuePath,
  observableMidHalfTicks,
  publicMarketEvents,
  shockDiagnostics,
  validateFairValueConfig,
  type FairValueConfig,
} from './fairValue';

const base: FairValueConfig = {
  initialTicks: 10_000,
  minTicks: 9_000,
  maxTicks: 11_000,
  stepIntervalMs: 1_000,
  durationMs: 120_000,
  meanReversionPerMille: 20,
  driftPerMille: 0,
  regimes: [{ fromMs: 0, volatilityTicks: 4 }],
  shocks: [],
};

const cfg = (overrides: Partial<FairValueConfig> = {}) => {
  const r = validateFairValueConfig({ ...base, ...overrides });
  if (!r.ok) throw new Error(r.problems.join('; '));
  return r.value;
};
const rng = (seed = 'fv-seed') => unwrap(deriveStream(seed, 'fair-value'));
const values = (cfgValue: FairValueConfig, seed?: string) =>
  generateFairValuePath(cfgValue, rng(seed)).filter((e) => e.type === 'fair_value_update').map((e) => (e.type === 'fair_value_update' ? e.fairValueTicks : 0));

describe('fair value process', () => {
  it('a fixed seed reproduces an identical path; another seed differs', () => {
    expect(generateFairValuePath(cfg(), rng())).toEqual(generateFairValuePath(cfg(), rng()));
    expect(values(cfg(), 'a')).not.toEqual(values(cfg(), 'b'));
  });

  it('emits one step per interval, stays within bounds and moves at most vol + pull + drift per step', () => {
    const config = cfg({ meanReversionPerMille: 0, minTicks: 9_990, maxTicks: 10_010, regimes: [{ fromMs: 0, volatilityTicks: 50 }] });
    const path = values(config);
    expect(path).toHaveLength(121);
    for (const v of path) {
      expect(v).toBeGreaterThanOrEqual(9_990);
      expect(v).toBeLessThanOrEqual(10_010);
    }
    const free = values(cfg({ meanReversionPerMille: 0 }));
    for (let i = 1; i < free.length; i += 1) expect(Math.abs((free[i] ?? 0) - (free[i - 1] ?? 0))).toBeLessThanOrEqual(4);
  });

  it('zero volatility, drift and reversion keeps the value constant', () => {
    expect(new Set(values(cfg({ regimes: [{ fromMs: 0, volatilityTicks: 0 }] })))).toEqual(new Set([10_000]));
  });

  it('full drift moves the value by exactly one tick per step', () => {
    const path = values(cfg({ regimes: [{ fromMs: 0, volatilityTicks: 0 }], meanReversionPerMille: 0, driftPerMille: 1000, durationMs: 10_000 }));
    expect(path).toEqual([10_000, 10_001, 10_002, 10_003, 10_004, 10_005, 10_006, 10_007, 10_008, 10_009, 10_010]);
  });

  it('mean reversion keeps the path closer to the anchor than a free random walk (same noise)', () => {
    const avgDistance = (mr: number) => {
      const path = values(cfg({ meanReversionPerMille: mr, durationMs: 600_000, minTicks: 1, maxTicks: 20_000, regimes: [{ fromMs: 0, volatilityTicks: 10 }] }), 'reversion');
      return path.reduce<number>((sum, v) => sum + Math.abs(v - 10_000), 0) / path.length;
    };
    expect(avgDistance(200)).toBeLessThan(avgDistance(0) / 2);
  });

  it('volatility regimes switch at their start time', () => {
    const config = cfg({ meanReversionPerMille: 0, regimes: [{ fromMs: 0, volatilityTicks: 0 }, { fromMs: 60_000, volatilityTicks: 20 }] });
    const path = values(config);
    expect(new Set(path.slice(0, 60))).toEqual(new Set([10_000]));
    expect(new Set(path.slice(60)).size).toBeGreaterThan(5);
  });
});

describe('news shocks', () => {
  const shocks = [
    { id: 'earnings', atMs: 30_500, deltaTicks: 120, headline: 'Synthetic earnings beat', visibility: 'public' as const },
    { id: 'leak', atMs: 60_000, deltaTicks: -50, headline: 'Private signal for informed traders', visibility: 'private' as const },
  ];

  it('change the value only at configured timestamps', () => {
    const config = cfg({ regimes: [{ fromMs: 0, volatilityTicks: 0 }], meanReversionPerMille: 300, shocks });
    const path = generateFairValuePath(config, rng());
    const changes: number[] = [];
    let last = 10_000;
    for (const e of path) {
      if (e.type !== 'fair_value_update') continue;
      if (e.fairValueTicks !== last) changes.push(e.at);
      last = e.fairValueTicks;
    }
    expect(changes).toEqual([30_500, 60_000]);
    expect(fairValueAt(path, 30_499)).toBe(10_000);
    expect(fairValueAt(path, 30_500)).toBe(10_120);
    // The anchor moves with the news, so mean reversion does not undo it.
    expect(fairValueAt(path, 59_999)).toBe(10_120);
    expect(fairValueAt(path, 120_000)).toBe(10_070);
  });

  it('are clamped to the configured bounds', () => {
    const config = cfg({ regimes: [{ fromMs: 0, volatilityTicks: 0 }], shocks: [{ id: 'crash', atMs: 1_000, deltaTicks: -5_000, headline: 'Synthetic crash', visibility: 'public' }] });
    expect(fairValueAt(generateFairValuePath(config, rng()), 1_000)).toBe(9_000);
  });

  it('produce post-shock diagnostics', () => {
    const config = cfg({ regimes: [{ fromMs: 0, volatilityTicks: 0 }], meanReversionPerMille: 0, shocks });
    const d = shockDiagnostics(generateFairValuePath(config, rng()), 'earnings', 10_000);
    expect(d).toEqual({ shockId: 'earnings', atMs: 30_500, valueBefore: 10_000, valueAfter: 10_120, valueAtWindowEnd: 10_120, maxExcursionTicks: 120 });
    expect(shockDiagnostics(generateFairValuePath(config, rng()), 'nope', 1)).toBeNull();
  });
});

describe('latent versus observable value (information boundary)', () => {
  it('the public projection contains public news only and never a fair value', () => {
    const config = cfg({
      shocks: [
        { id: 'pub', atMs: 5_000, deltaTicks: 10, headline: 'Public synthetic headline', visibility: 'public' },
        { id: 'priv', atMs: 6_000, deltaTicks: 10, headline: 'Secret informed signal', visibility: 'private' },
      ],
    });
    const visible = publicMarketEvents(generateFairValuePath(config, rng()));
    expect(visible.map((e) => e.type)).toEqual(['news']);
    const serialized = JSON.stringify(visible);
    expect(serialized).not.toMatch(/fairValue|Secret informed/);
  });

  it('observable mid comes from the book only, in integer half-ticks', () => {
    expect(observableMidHalfTicks(9_999, 10_002)).toBe(20_001);
    expect(observableMidHalfTicks(null, 10_002)).toBeNull();
  });

  it('player actions cannot change the exogenous path (it depends only on config and its own stream)', () => {
    const root = unwrap(createPrng('fv-seed'));
    const a = generateFairValuePath(cfg(), rng());
    expect(generateFairValuePath(cfg(), unwrap(deriveStream('fv-seed', 'fair-value')))).toEqual(a);
    expect(generateFairValuePath(cfg(), root)).not.toEqual(a);
  });
});

describe('parameter validation', () => {
  it.each([
    [{ initialTicks: NaN }, 'initialTicks must be an integer'],
    [{ initialTicks: Infinity }, 'initialTicks must be an integer'],
    [{ initialTicks: 100.5 }, 'initialTicks must be an integer'],
    [{ minTicks: 12_000 }, 'minTicks must not exceed maxTicks'],
    [{ initialTicks: 8_000 }, 'initialTicks must lie within'],
    [{ stepIntervalMs: 0 }, 'stepIntervalMs must be an integer'],
    [{ meanReversionPerMille: 1001 }, 'meanReversionPerMille must be an integer'],
    [{ regimes: [] }, 'regimes must be a non-empty array'],
    [{ regimes: [{ fromMs: 5, volatilityTicks: 1 }] }, 'regimes[0].fromMs must be 0'],
    [{ regimes: [{ fromMs: 0, volatilityTicks: 1 }, { fromMs: 0, volatilityTicks: 2 }] }, 'strictly increasing'],
    [{ regimes: [{ fromMs: 0, volatilityTicks: -1 }] }, 'volatilityTicks must be an integer'],
    [{ shocks: [{ id: 'x', atMs: 999_999, deltaTicks: 1, headline: 'late news', visibility: 'public' }] }, 'within the run duration'],
    [{ shocks: [{ id: 'x', atMs: 1, deltaTicks: 0, headline: 'no-op', visibility: 'public' }] }, 'non-zero integer'],
    [{ shocks: [{ id: 'x', atMs: 1, deltaTicks: 1, headline: 'dup', visibility: 'public' }, { id: 'x', atMs: 2, deltaTicks: 1, headline: 'dup', visibility: 'public' }] }, 'is duplicated'],
    [{ shocks: [{ id: 'x', atMs: 1, deltaTicks: 1, headline: 'news', visibility: 'secret' }] }, 'visibility must be'],
    [{ durationMs: 1_800_000, stepIntervalMs: 1 }, 'must not exceed 100000 steps'],
  ])('rejects %j (%s)', (overrides, fragment) => {
    const r = validateFairValueConfig({ ...base, ...overrides });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join('\n')).toContain(fragment);
  });

  it('rejects non-objects and returns all problems at once', () => {
    expect(validateFairValueConfig(null)).toEqual({ ok: false, problems: ['config must be an object'] });
    const r = validateFairValueConfig({ ...base, minTicks: -1, driftPerMille: 5000 });
    expect(r.ok ? 0 : r.problems.length).toBe(2);
  });

  it('maps the S01 example scenario to a valid calm config', () => {
    const r = fairValueConfigFromScenario(scenarioS01);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value).toMatchObject({ initialTicks: 10_000, minTicks: 5_000, maxTicks: 15_000, durationMs: 120_000, meanReversionPerMille: 20, regimes: [{ fromMs: 0, volatilityTicks: 4 }] });
  });
});
