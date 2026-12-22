import { describe, expect, it } from 'vitest';
import s01 from '../../content/scenarios/scenario-S01.json';
import s04 from '../../content/scenarios/scenario-S04.json';
import { engineOptions, engineScenario, type ScenarioFile } from '../content/scenarios';
import type { OrderId, PriceTicks, Quantity, RunState, Transition } from '../core/types';
import { createEngine, isRejection, revealRun } from '../core/sim';

const informed = s04 as unknown as ScenarioFile;
const must = (t: Transition): RunState => {
  if (t.rejection !== null) throw new Error(t.rejection.code);
  return t.state;
};

function playInformed(seed: string) {
  const api = createEngine(engineOptions(informed));
  const created = api.createRun(engineScenario(informed), seed);
  if (isRejection(created)) throw new Error(created.code);
  let s = must(api.start(created));
  const seen: string[] = [];
  for (let at = 1_000; at < 120_000; at += 10_000) {
    const t = api.advanceUntil(s, at);
    seen.push(...t.events.map((e) => JSON.stringify(e)));
    s = must(t);
    for (const o of api.getPlayerView(s).myOrders) s = must(api.submitAction(s, { kind: 'cancel', orderId: o.id }));
    const mark = api.getPlayerView(s).markTicks;
    const pos = api.getPlayerView(s).portfolio.position;
    s = api.submitAction(s, { kind: 'place_limit', orderId: `b${at}` as OrderId, side: 'buy', priceTicks: (mark - 1) as PriceTicks, quantity: 2 as Quantity }).state;
    if (pos >= 2) s = api.submitAction(s, { kind: 'place_limit', orderId: `a${at}` as OrderId, side: 'sell', priceTicks: (mark + 1) as PriceTicks, quantity: 2 as Quantity }).state;
    seen.push(JSON.stringify(api.getPlayerView(s)));
    if (at < 119_000) expect(revealRun(s)).toMatchObject({ code: 'REVEAL_NOT_ALLOWED' });
  }
  const end = api.advanceUntil(s, 120_000);
  seen.push(...end.events.map((e) => JSON.stringify(e)));
  return { api, state: must(end), seen };
}

describe('after-run reveal (TASK-4.3.3)', () => {
  it('is refused while the round runs, and nothing private reaches the player before the end', () => {
    const { seen } = playInformed('reveal01');
    const text = seen.join('\n');
    expect(text).not.toContain('Private upgrade');
    expect(text).not.toContain('fair_value_update');
    expect(text).not.toContain('informed-trader');
  });

  it('after the end, reveals the hidden value path, the private news and who was on the other side of each fill', () => {
    const { api, state } = playInformed('reveal01');
    const reveal = revealRun(state);
    if (isRejection(reveal)) throw new Error(reveal.code);
    const view = api.getPlayerView(state);
    expect(reveal.privateNews).toEqual([{ at: 50_000, headline: 'Private upgrade' }]);
    expect(reveal.fairValue[0]).toEqual({ at: 0, fairValueTicks: 10_000 });
    expect(reveal.fairValue.some((p) => p.at === 50_000)).toBe(true);
    expect(reveal.myFills.map((f) => [f.fillId, f.at, f.priceTicks, f.quantity])).toEqual(view.myFills.map((f) => [f.id, f.at, f.priceTicks, f.quantity]));
    expect(reveal.myFills.length).toBeGreaterThan(0);
    expect(new Set(reveal.myFills.map((f) => f.counterparty)).size).toBeGreaterThan(1);
    // The hidden value recorded for a fill is the one in force at that moment.
    for (const f of reveal.myFills) {
      const inForce = reveal.fairValue.filter((p) => p.at <= f.at).at(-1);
      expect(f.fairValueTicks).toBe(inForce?.fairValueTicks);
    }
  });

  it('is refused for a scenario that reveals nothing, even after the end', () => {
    const classic = s01 as unknown as ScenarioFile;
    const api = createEngine(engineOptions(classic));
    const created = api.createRun(engineScenario(classic), 'reveal02');
    if (isRejection(created)) throw new Error(created.code);
    const done = must(api.advanceUntil(must(api.start(created)), 120_000));
    expect(api.getPlayerView(done).status).toBe('finished');
    expect(revealRun(done)).toEqual({ code: 'REVEAL_NOT_ALLOWED', message: 'Hidden information is shown only after the round ends, and only in scenarios that explain it.' });
  });
});
