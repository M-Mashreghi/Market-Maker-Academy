/** Metrics input from a finished run (TASK-6.2): the player's own events, public samples and the engine result. */
import type { MarketSample } from '../../app/adapter';
import type { DomainEvent, RunResult, ScenarioDefinition } from '../../core/types';
import { fillRows } from '../account/account';
import { metricsOf, type Metrics, type PathPoint } from './metrics';

export function metricsOfRun(events: readonly DomainEvent[], samples: readonly MarketSample[], result: RunResult, scenario: ScenarioDefinition): Metrics {
  const rows = fillRows(events, scenario);
  let acceptedOrders = 0;
  let acceptedQuantity = 0;
  let rejectedOrders = 0;
  for (const e of events) {
    if (e.type === 'order_accepted') {
      acceptedOrders += 1;
      acceptedQuantity += e.order.quantity;
    } else if (e.type === 'order_rejected') rejectedOrders += 1;
  }
  const start: PathPoint = { at: 0, cashMinor: scenario.portfolio.initialCashMinor, position: scenario.portfolio.initialInventory, markTicks: scenario.asset.initialMidTicks };
  const end: PathPoint = { at: result.endedAtMs, cashMinor: result.finalPortfolio.cashMinor, position: result.finalPortfolio.position, markTicks: result.valuation.markTicks };
  const middle = samples.filter((s) => s.at > 0 && s.at < result.endedAtMs).map((s) => ({ at: s.at, cashMinor: s.cashMinor, position: s.position, markTicks: s.markTicks }));
  return metricsOf({
    points: [start, ...middle, end],
    fills: rows.map((r) => ({ at: r.at, side: r.side, quantity: r.quantity, priceTicks: r.priceTicks, feeMinor: r.feeMinor })),
    acceptedOrders,
    acceptedQuantity,
    rejectedOrders,
    endMs: result.endedAtMs,
    finalMarkTicks: result.valuation.markTicks,
    tickValueMinor: scenario.asset.tickValueMinor,
    startMidTicks: scenario.asset.initialMidTicks,
    startInventory: scenario.portfolio.initialInventory,
    startCashMinor: scenario.portfolio.initialCashMinor,
  });
}
