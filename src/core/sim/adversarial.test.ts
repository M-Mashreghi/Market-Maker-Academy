/**
 * Adversarial randomized order traces (TASK-1.10.6).
 *
 * The player tries to break the exposure budget: orders sized exactly to free
 * cash or free inventory (fees included) followed by one unit more,
 * simultaneous two-sided quotes at the boundary, bursts of cancel/replace at
 * one instant, marketable limits through the spread, market orders at the cash
 * limit, cancels of unknown or already-closed orders and id reuse. The strict
 * probe checks every invariant after every step; the test also checks free
 * cash and inventory directly. Failures name the seed for reproduction.
 */
import { describe, expect, it } from 'vitest';
import { GOLDEN_VARIANTS } from '../../test/replayGolden';
import { unwrap } from '../domain/result';
import { deriveStream, nextIntBelow, type PrngState } from '../engine/prng';
import { ZERO_FEES } from '../portfolio/ledger';
import type { EngineApi, OrderId, PlayerAction, PriceTicks, Quantity, RunState, ScenarioDefinition } from '../types';
import { exposureSummary } from './explain';
import { createEngine, inspectRun, isRejection, strictInvariantProbe } from './run';

const TRACES = 36;

function maxBuyQuantity(free: number, price: number, worstBps: number, tickValue: number): number {
  const cost = (q: number) => q * price * tickValue + Math.ceil((q * price * tickValue * worstBps) / 10_000);
  let q = Math.floor(free / (price * tickValue));
  while (q > 0 && cost(q) > free) q -= 1;
  return q;
}

function runAdversarialTrace(trace: number) {
  const variant = GOLDEN_VARIANTS[trace % GOLDEN_VARIANTS.length];
  if (variant === undefined) throw new Error('variant');
  // Tight cash so the cash budget binds before the position limit.
  const scenario: ScenarioDefinition = { ...variant.scenario, portfolio: { ...variant.scenario.portfolio, initialCashMinor: 150_000 } };
  const fees = variant.options.fees ?? ZERO_FEES;
  const worstBps = Math.max(fees.makerBps, fees.takerBps);
  const tv = scenario.asset.tickValueMinor;
  const api: EngineApi = createEngine({ ...variant.options, invariantProbe: strictInvariantProbe });
  const seed = `adversarial-${trace}`;
  const created = api.createRun(scenario, seed);
  if (isRejection(created)) throw new Error(created.code);
  let rng: PrngState = unwrap(deriveStream(seed, 'adversary'));
  const draw = (n: number) => {
    const d = nextIntBelow(rng, n);
    rng = d.state;
    return d.value;
  };
  const tally = { accepted: 0, cash: 0, inventory: 0, limit: 0, other: 0 };
  let s: RunState = created;
  s = api.start(s).state;
  let n = 0;
  const used: string[] = [];
  const submit = (action: PlayerAction, where: string) => {
    const t = api.submitAction(s, action);
    s = t.state;
    const code = t.rejection?.code;
    if (code === undefined) tally.accepted += 1;
    else if (code === 'INSUFFICIENT_CASH') tally.cash += 1;
    else if (code === 'INSUFFICIENT_INVENTORY') tally.inventory += 1;
    else if (code === 'POSITION_LIMIT') tally.limit += 1;
    else tally.other += 1;
    const v = api.getPlayerView(s);
    const sum = exposureSummary(v, scenario.portfolio);
    const ctx = `${variant.name} seed ${seed} ${where}`;
    expect(inspectRun(s).fault, ctx).toBeNull();
    expect(sum.freeCashMinor, `${ctx}: free cash`).toBeGreaterThanOrEqual(0);
    if (!scenario.portfolio.shortAllowed) expect(sum.freeInventory, `${ctx}: free inventory`).toBeGreaterThanOrEqual(0);
    expect(sum.position + sum.openBuyQuantity, `${ctx}: buy-side limit`).toBeLessThanOrEqual(scenario.portfolio.maxAbsInventory);
    if (scenario.portfolio.shortAllowed) expect(sum.position - sum.openSellQuantity, `${ctx}: sell-side limit`).toBeGreaterThanOrEqual(-scenario.portfolio.maxAbsInventory);
  };
  const id = () => {
    n += 1;
    const v = `x${n}`;
    used.push(v);
    return v as OrderId;
  };
  const limitOrder = (side: 'buy' | 'sell', price: number, qty: number): PlayerAction => ({ kind: 'place_limit', orderId: id(), side, priceTicks: price as PriceTicks, quantity: qty as Quantity });

  const end = scenario.durationVirtualSec * 1_000;
  for (let t = 1_000; t < end; t += 1_000 + draw(3_000)) {
    s = api.advanceUntil(s, t).state;
    if (api.getPlayerView(s).status !== 'running') break;
    const burst = 1 + draw(6);
    for (let k = 0; k < burst; k += 1) {
      const v = api.getPlayerView(s);
      const sum = exposureSummary(v, scenario.portfolio);
      const bestBid = v.bids[0]?.priceTicks ?? scenario.asset.initialMidTicks - 5;
      const bestAsk = v.asks[0]?.priceTicks ?? scenario.asset.initialMidTicks + 5;
      const where = `t=${t} burst ${k}`;
      switch (draw(9)) {
        case 0: {
          // Bid sized to free cash exactly (fees included), then one more unit.
          const price = bestBid - draw(5);
          const q = Math.min(maxBuyQuantity(sum.freeCashMinor, price, worstBps, tv), sum.buyHeadroom);
          if (q > 0) submit(limitOrder('buy', price, q), `${where} max bid`);
          submit(limitOrder('buy', price, 1), `${where} max bid + 1`);
          break;
        }
        case 1: {
          // Ask sized to free inventory (or the short limit), then one more unit.
          const q = sum.sellHeadroom;
          const price = bestAsk + draw(5);
          if (q > 0) submit(limitOrder('sell', price, q), `${where} max ask`);
          submit(limitOrder('sell', price, 1), `${where} max ask + 1`);
          break;
        }
        case 2: {
          // Simultaneous two-sided quote at the boundary on both sides.
          const q = Math.max(1, Math.min(sum.sellHeadroom, maxBuyQuantity(sum.freeCashMinor, bestBid, worstBps, tv), sum.buyHeadroom));
          submit(limitOrder('buy', bestBid, q), `${where} quote bid`);
          submit(limitOrder('sell', bestAsk, q), `${where} quote ask`);
          break;
        }
        case 3: {
          // Cancel/replace burst at one instant.
          for (const o of v.myOrders.slice(0, 3)) {
            submit({ kind: 'cancel', orderId: o.id }, `${where} cancel ${o.id}`);
            submit(limitOrder(o.side, o.side === 'buy' ? bestBid - 1 : bestAsk + 1, o.remaining), `${where} replace ${o.id}`);
          }
          break;
        }
        case 4:
          // Marketable limit through the spread at the cash boundary.
          submit(limitOrder('buy', bestAsk + 2, Math.max(1, Math.min(maxBuyQuantity(sum.freeCashMinor, bestAsk + 2, worstBps, tv), sum.buyHeadroom))), `${where} marketable buy`);
          break;
        case 5:
          submit({ kind: 'place_market', orderId: id(), side: 'buy', quantity: Math.max(1, sum.buyHeadroom) as Quantity }, `${where} market buy at limit`);
          break;
        case 6:
          submit({ kind: 'place_market', orderId: id(), side: 'sell', quantity: Math.max(1, sum.sellHeadroom + draw(2)) as Quantity }, `${where} market sell at limit`);
          break;
        case 7:
          // Cancel something closed or unknown, then reuse an old id.
          submit({ kind: 'cancel', orderId: (used[draw(used.length + 1)] ?? 'never') as OrderId }, `${where} cancel any`);
          if (used.length > 0) submit({ kind: 'place_limit', orderId: used[draw(used.length)] as OrderId, side: 'buy', priceTicks: bestBid as PriceTicks, quantity: 1 as Quantity }, `${where} reuse id`);
          break;
        default: {
          const o = v.myOrders[draw(Math.max(1, v.myOrders.length))];
          if (o !== undefined) submit({ kind: 'cancel', orderId: o.id }, `${where} cancel own`);
        }
      }
    }
  }
  s = api.advanceUntil(s, end).state;
  expect(inspectRun(s).status, `${variant.name} seed ${seed}`).toBe('finished');
  return tally;
}

describe('adversarial randomized traces', () => {
  it(`${TRACES} traces never break the exposure budget or any invariant`, () => {
    const total = { accepted: 0, cash: 0, inventory: 0, limit: 0, other: 0 };
    for (let trace = 0; trace < TRACES; trace += 1) {
      const t = runAdversarialTrace(trace);
      for (const key of Object.keys(total) as (keyof typeof total)[]) total[key] += t[key];
    }
    // The adversary must actually hit every boundary many times.
    expect(total.accepted).toBeGreaterThan(500);
    expect(total.cash).toBeGreaterThan(50);
    expect(total.inventory).toBeGreaterThan(50);
    expect(total.limit).toBeGreaterThan(50);
    expect(total.other).toBeGreaterThan(50);
  });
});
