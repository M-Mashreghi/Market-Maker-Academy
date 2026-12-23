import { describe, expect, it } from 'vitest';
import { createEngine, inspectRun, isRejection, strictInvariantProbe } from '../../core/sim';
import { findMode, GAME_MODES } from './modes';

describe('game modes', () => {
  it('offers Classic, Volatility Storm and Informed Traders in that order', () => {
    expect(GAME_MODES.map((m) => m.title)).toEqual(['Classic', 'Tight or Wide?', 'Inventory Trap', 'Informed Traders', 'Breaking News', 'Liquidity Drought', 'Rival Market Maker', 'Latency Challenge', 'Volatility Storm', 'Multi-Regime Tournament']);
    expect(findMode('storm')?.scenario.id).toBe('S09');
    expect(findMode('nope')).toBeUndefined();
  });

  it.each(GAME_MODES.map((m) => [m.id, m] as const))('%s starts a valid run that finishes cleanly', (_id, mode) => {
    const api = createEngine({ ...mode.engineOptions, invariantProbe: strictInvariantProbe });
    const created = api.createRun(mode.scenario, 'mode-check');
    if (isRejection(created)) throw new Error(created.code);
    const started = api.start(created);
    expect(started.rejection).toBeNull();
    const done = api.advanceUntil(started.state, mode.scenario.durationVirtualSec * 1_000);
    expect(inspectRun(done.state).status).toBe('finished');
    expect(inspectRun(done.state).fault).toBeNull();
  });

  it.each(GAME_MODES.map((m) => [m.id, m] as const))('%s rules match its scenario limits', (_id, mode) => {
    const p = mode.scenario.portfolio;
    const text = mode.rules.join(' ');
    expect(text).toContain(`${(p.initialCashMinor / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })} in cash`);
    expect(text).toContain(p.shortAllowed ? `between -${p.maxAbsInventory} and ${p.maxAbsInventory} units` : `between 0 and ${p.maxAbsInventory} units`);
    expect(text).toMatch(mode.engineOptions.fees === undefined ? /no fees/ : /fee/);
    const secs = mode.scenario.durationVirtualSec;
    expect(text).toContain(secs % 60 === 0 ? `${secs / 60} minutes of simulated time` : `${secs} seconds of simulated time`);
  });

  it.each(GAME_MODES.map((m) => [m.id, m] as const))('%s keeps a believable price on 40 seeds', (_id, mode) => {
    const start = mode.scenario.asset.initialMidTicks;
    for (let i = 0; i < 40; i += 1) {
      const api = createEngine(mode.engineOptions);
      const created = api.createRun(mode.scenario, `price-${i}`);
      if (isRejection(created)) throw new Error(created.code);
      let state = api.start(created).state;
      for (let t = 10_000; t <= mode.scenario.durationVirtualSec * 1_000; t += 10_000) {
        state = api.advanceUntil(state, t).state;
        const view = api.getPlayerView(state);
        for (const price of [view.bids[0]?.priceTicks, view.asks[0]?.priceTicks]) {
          if (price !== undefined) expect(Math.abs(price - start), `${mode.id} seed price-${i} at ${t} ms`).toBeLessThan(300);
        }
      }
    }
  });

  it('never describes when or how far a private shock moves the price', () => {
    for (const mode of GAME_MODES) {
      const publicText = [mode.summary, mode.goal, ...mode.rules].join(' ');
      for (const shock of mode.engineOptions.shocks ?? []) {
        if (shock.visibility !== 'private') continue;
        expect(publicText).not.toContain(shock.headline);
        expect(publicText).not.toContain(String(shock.deltaTicks));
        expect(publicText).not.toContain(String(shock.atMs / 1_000));
      }
    }
  });
});
