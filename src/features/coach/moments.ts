/**
 * Explanations of the player's first quote, fill and rejection (TASK-2.8.2 to
 * 2.8.4). Each is tied to the recorded event it describes and uses only the
 * player's own events and public rules: never who traded, or why.
 */
import { ZERO_FEES, type FeeSchedule } from '../../core/portfolio/ledger';
import { limitBuyReservation, riskPolicyFromScenario } from '../../core/risk';
import type { DomainEvent, ScenarioDefinition } from '../../core/types';
import { fillRows, money, signed, signedMoney } from '../account/account';

export interface Moment {
  readonly id: 'quote' | 'fill' | 'rejection';
  readonly title: string;
  readonly text: string;
  /** Number of the event this explains. */
  readonly eventSeq: number;
}

const units = (n: number) => `${n} ${n === 1 ? 'unit' : 'units'}`;

/** In the order they happened. */
export function firstMoments(events: readonly DomainEvent[], scenario: ScenarioDefinition, fees: FeeSchedule = ZERO_FEES): readonly Moment[] {
  const feeFree = fees.makerBps === 0 && fees.takerBps === 0;
  const moments: Moment[] = [];

  const order = events.find((e) => e.type === 'order_accepted');
  if (order?.type === 'order_accepted' && order.order.kind === 'limit') {
    const { side, quantity, priceTicks, id } = order.order;
    const next = events[events.indexOf(order) + 1];
    const tradedAtOnce = next?.type === 'fill' && next.at === order.at && [next.fill.makerOrderId, next.fill.takerOrderId].includes(id);
    let text: string;
    if (tradedAtOnce) text = `Order ${id} met a waiting order at a price you accept, so it traded at once. Any part left over waits in the market and keeps ${side === 'buy' ? 'cash' : 'units'} reserved until it fills or is canceled.`;
    else if (side === 'buy') {
      const reserved = limitBuyReservation(quantity, priceTicks, riskPolicyFromScenario(scenario, fees));
      const amount = reserved.ok ? `${money(reserved.value)} of your cash` : 'part of your cash';
      text = `Order ${id}, to buy ${units(quantity)} at ${priceTicks} ticks, reserves ${amount}${feeFree ? '' : ', the highest possible fee included'}. The money is still yours, but no other order can use it until this one fills or is canceled. A sell order reserves units in the same way.`;
    } else {
      text = `Order ${id}, to sell ${units(quantity)} at ${priceTicks} ticks, reserves ${units(quantity)} of your inventory. They are still yours, but no other order can offer them until this one fills or is canceled. A buy order reserves cash in the same way.`;
    }
    moments.push({ id: 'quote', title: 'Your first order', text, eventSeq: order.seq });
  }

  const fill = fillRows(events, scenario)[0];
  if (fill !== undefined) {
    const fee = feeFree ? 'This mode charges no fees.' : `The fee of ${money(fill.feeMinor)} is already included in the cash change.`;
    moments.push({
      id: 'fill',
      title: 'Your first fill',
      text: `Another trader accepted the price of order ${fill.orderId}: you ${fill.side === 'buy' ? 'bought' : 'sold'} ${units(fill.quantity)} at ${fill.priceTicks} ticks. Cash ${signedMoney(fill.cashDeltaMinor)}, inventory ${signed(fill.positionDelta)} to ${fill.positionAfter}. ${fee} What was reserved for the filled part is no longer reserved. You earn the spread only once the other side fills too, and until then a price move can help or hurt you.`,
      eventSeq: fill.eventSeq,
    });
  }

  const rejected = events.find((e) => e.type === 'order_rejected');
  if (rejected?.type === 'order_rejected') {
    moments.push({ id: 'rejection', title: 'Your first rejected order', text: `${rejected.rejection.message} The rejected order changed nothing: no cash or units moved or were reserved by it. Change the price or size, or cancel an open order, and submit again.`, eventSeq: rejected.seq });
  }
  return moments.sort((a, b) => a.eventSeq - b.eventSeq);
}
