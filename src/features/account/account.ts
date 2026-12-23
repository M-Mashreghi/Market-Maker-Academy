/**
 * Account model (TASK-2.6). Pure: derived only from the player's own events,
 * the public view and the scenario's public numbers.
 */
import { formatMinor } from '../../core/domain';
import { exposureSummary } from '../../core/sim';
import { PLAYER_ACTOR_ID, type CashMinor, type DomainEvent, type Fill, type PublicRunView, type ScenarioDefinition, type Side } from '../../core/types';

export const money = (minor: number) => formatMinor(minor as CashMinor);
/** Money with an explicit sign, so gain and loss never depend on color. */
export const signedMoney = (minor: number) => (minor > 0 ? `+${money(minor)}` : money(minor));
export const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export interface AccountValue {
  readonly markTicks: number;
  readonly inventoryMinor: number;
  readonly equityMinor: number;
  readonly pnlMinor: number;
}

/** Equity at the engine's public mark. */
export function accountValue(view: Pick<PublicRunView, 'markTicks' | 'portfolio'>, scenario: ScenarioDefinition): AccountValue {
  const { asset, portfolio: start } = scenario;
  const { markTicks } = view;
  const inventoryMinor = view.portfolio.position * markTicks * asset.tickValueMinor;
  const equityMinor = view.portfolio.cashMinor + inventoryMinor;
  return { markTicks, inventoryMinor, equityMinor, pnlMinor: equityMinor - (start.initialCashMinor + start.initialInventory * asset.initialMidTicks * asset.tickValueMinor) };
}

export interface FillRow {
  readonly id: string;
  /** Number of the fill event in the event log. */
  readonly eventSeq: number;
  readonly at: number;
  readonly side: Side;
  readonly quantity: number;
  readonly priceTicks: number;
  readonly feeMinor: number;
  readonly cashDeltaMinor: number;
  readonly positionDelta: number;
  readonly positionAfter: number;
  readonly cashAfterMinor: number;
  readonly orderId: string;
  /** The event that accepted the order behind this fill. */
  readonly orderSeq: number | null;
}

const own = (fill: Fill) =>
  fill.makerActorId === PLAYER_ACTOR_ID
    ? { orderId: fill.makerOrderId, feeMinor: fill.makerFeeMinor, side: (fill.aggressorSide === 'buy' ? 'sell' : 'buy') as Side }
    : { orderId: fill.takerOrderId, feeMinor: fill.takerFeeMinor, side: fill.aggressorSide };

/** Every player fill with its effect on cash and inventory, oldest first. */
export function fillRows(events: readonly DomainEvent[], scenario: ScenarioDefinition): readonly FillRow[] {
  const accepted = new Map<string, number>();
  const rows: FillRow[] = [];
  let cash = scenario.portfolio.initialCashMinor;
  let position = scenario.portfolio.initialInventory;
  for (const e of events) {
    if (e.type === 'order_accepted') accepted.set(e.order.id, e.seq);
    if (e.type !== 'fill') continue;
    const { orderId, feeMinor, side } = own(e.fill);
    const direction = side === 'buy' ? 1 : -1;
    const { quantity, priceTicks } = e.fill;
    const cashDeltaMinor = -direction * quantity * priceTicks * scenario.asset.tickValueMinor - feeMinor;
    const positionDelta = direction * quantity;
    cash += cashDeltaMinor;
    position += positionDelta;
    rows.push({ id: e.fill.id, eventSeq: e.seq, at: e.at, side, quantity, priceTicks, feeMinor, cashDeltaMinor, positionDelta, positionAfter: position, cashAfterMinor: cash, orderId, orderSeq: accepted.get(orderId) ?? null });
  }
  return rows;
}

export interface RiskAlert {
  readonly id: string;
  readonly text: string;
}

/** Plain-language warnings about the player's current exposure. Facts only: no prediction, no hidden data. */
export function riskAlerts(view: PublicRunView, scenario: ScenarioDefinition): readonly RiskAlert[] {
  if (view.status === 'finished') return [];
  const { maxAbsInventory: max, shortAllowed } = scenario.portfolio;
  const s = exposureSummary(view, { maxAbsInventory: max, shortAllowed });
  const alerts: RiskAlert[] = [];
  const near = Math.ceil(max * 0.8);
  if (s.position >= near) alerts.push({ id: 'long', text: `You hold ${s.position} of at most ${max} units. A falling price costs you on every unit. Selling, or quoting lower prices, reduces the position.` });
  if (s.position <= -near) alerts.push({ id: 'short', text: `You are short ${-s.position} of at most ${max} units. A rising price costs you on every unit. Buying, or quoting higher prices, reduces the position.` });
  if (!shortAllowed && s.position === 0) alerts.push({ id: 'flat', text: 'You have no units left and short selling is not allowed here, so you can only buy until a buy order fills.' });
  if (s.freeCashMinor * 10 < s.cashMinor) alerts.push({ id: 'cash', text: `Only ${money(s.freeCashMinor)} of your cash is free. Your open buy orders reserve the rest; canceling one releases it.` });
  if (s.openBuyQuantity > 0 && s.openSellQuantity === 0) alerts.push({ id: 'one-sided-buy', text: 'You only have buy orders open. Fills can only add to your position until you also offer to sell.' });
  if (s.openSellQuantity > 0 && s.openBuyQuantity === 0) alerts.push({ id: 'one-sided-sell', text: 'You only have sell orders open. Fills can only reduce your position until you also bid to buy.' });
  return alerts;
}
