/**
 * Public news regression tests (ADR-0010): traded prices follow a public
 * headline, nobody reacts early, and neither private news nor hidden fair
 * value ever reaches an uninformed agent.
 */
import { describe, expect, it } from 'vitest';
import { createEngine, inspectRun, isRejection } from '../core/sim';
import type { NewsShock } from '../core/market/fairValue';
import type { DomainEvent, ScenarioDefinition } from '../core/types';
import { findMode } from '../features/play/modes';

const storm = findMode('storm');
const downgrade = storm?.engineOptions.shocks?.[0];
if (storm === undefined || downgrade === undefined) throw new Error('storm mode needs its headline');
const NEWS_AT = downgrade.atMs;
const START = storm.scenario.asset.initialMidTicks as number;
const END = storm.scenario.durationVirtualSec * 1_000;
const REACTION_MS = 10_000;

function begin(seed: string, shocks: readonly NewsShock[], scenario: ScenarioDefinition) {
  const api = createEngine({ shocks });
  const created = api.createRun(scenario, seed);
  if (isRejection(created)) throw new Error(created.code);
  return { api, state: api.start(created).state };
}

function eventsOf(seed: string, shocks: readonly NewsShock[], scenario: ScenarioDefinition = storm?.scenario as ScenarioDefinition): readonly DomainEvent[] {
  const { api, state } = begin(seed, shocks, scenario);
  return inspectRun(api.advanceUntil(state, END).state).events;
}

/** What the agents did, without the event numbers that hidden events shift. */
const behavior = (events: readonly DomainEvent[]) =>
  events.flatMap((e) => {
    if (e.type === 'order_accepted') return [`${e.at} ${e.order.actorId} ${e.order.kind} ${e.order.side} ${e.order.quantity} ${e.order.kind === 'limit' ? e.order.priceTicks : ''}`];
    if (e.type === 'fill') return [`${e.at} fill ${e.fill.makerActorId} ${e.fill.takerActorId} ${e.fill.quantity}@${e.fill.priceTicks}`];
    return e.type === 'order_canceled' ? [`${e.at} cancel ${e.orderId}`] : [];
  });

describe('public news', () => {
  it.each([-60, 60])('a %i tick headline moves the market its way within ten seconds and it stays there, on 100 seeds', (deltaTicks) => {
    for (let i = 0; i < 100; i += 1) {
      const { api, state } = begin(`news-${i}`, [{ ...downgrade, deltaTicks }], storm.scenario);
      const before = api.advanceUntil(state, NEWS_AT - 1).state;
      const after = api.advanceUntil(before, NEWS_AT + REACTION_MS).state;
      const moved = (api.getPlayerView(after).markTicks - api.getPlayerView(before).markTicks) * Math.sign(deltaTicks);
      expect(moved, `seed news-${i}`).toBeGreaterThan(20);
      expect(moved, `seed news-${i}`).toBeLessThan(120);
      const late = inspectRun(api.advanceUntil(after, END).state).events.flatMap((e) => (e.type === 'fill' && e.at > NEWS_AT + REACTION_MS ? [e.fill.priceTicks as number] : []));
      expect(late.length).toBeGreaterThan(0);
      for (const price of late) expect(Math.abs(price - (START + deltaTicks)), `seed news-${i}`).toBeLessThan(60);
    }
  });

  it('nobody reacts before the headline: until then the run is identical to one without news', () => {
    for (let i = 0; i < 30; i += 1) {
      const early = (events: readonly DomainEvent[]) => events.filter((e) => e.at < NEWS_AT);
      const withNews = eventsOf(`early-${i}`, [downgrade]);
      const without = eventsOf(`early-${i}`, []);
      expect(early(withNews)).toEqual(early(without));
      expect(behavior(withNews)).not.toEqual(behavior(without));
    }
  });

  it('uninformed agents behave the same with and without private news', () => {
    for (let i = 0; i < 30; i += 1) {
      expect(behavior(eventsOf(`private-${i}`, [{ ...downgrade, visibility: 'private' }]))).toEqual(behavior(eventsOf(`private-${i}`, [])));
    }
  });

  it('uninformed agents behave the same whatever the hidden fair value does, even after public news', () => {
    // No hidden noise at all: one regime with zero volatility for the whole run.
    const { type, activityPerMinute } = storm.scenario.eventModel;
    const calm = { ...storm.scenario, eventModel: { type, activityPerMinute, volatilityTicks: 0 } };
    for (let i = 0; i < 30; i += 1) {
      const hidden = (events: readonly DomainEvent[]) => events.filter((e) => e.type === 'fair_value_update').map((e) => ('fairValueTicks' in e ? e.fairValueTicks : null));
      const [wild, flat] = [eventsOf(`hidden-${i}`, [downgrade]), eventsOf(`hidden-${i}`, [downgrade], calm)];
      expect(hidden(wild)).not.toEqual(hidden(flat));
      expect(behavior(wild)).toEqual(behavior(flat));
    }
  });

  it('the player sees the headline only, never its size in ticks', () => {
    const { api, state } = begin('view', [downgrade], storm.scenario);
    const news = api.getPlayerView(api.advanceUntil(state, NEWS_AT).state).recentEvents.filter((e) => e.type === 'news');
    expect(news).toHaveLength(1);
    expect(Object.keys(news[0] ?? {}).sort()).toEqual(['at', 'headline', 'seq', 'type', 'visibility']);
  });
});
