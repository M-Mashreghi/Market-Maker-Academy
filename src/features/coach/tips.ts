/**
 * First-run tips (TASK-2.7.3). Pure: the tip depends only on what the player
 * has done so far, read from their own events.
 */
import type { DomainEvent, RunStatus } from '../../core/types';

export interface Tip {
  readonly id: 'quote' | 'advance' | 'wait' | 'requote' | 'filled' | 'finished';
  /** 1 to TIP_STEPS. */
  readonly step: number;
  readonly title: string;
  readonly text: string;
}

export const TIP_STEPS = 4;

export function currentTip(events: readonly DomainEvent[], now: number, status: RunStatus, openOrders: number): Tip {
  const placed = events.some((e) => e.type === 'order_accepted');
  const filled = events.some((e) => e.type === 'fill');
  if (status === 'finished') return { id: 'finished', step: 4, title: 'Read your result', text: 'The session is over. Open your debrief to see what happened and one thing to work on.' };
  if (!placed) return { id: 'quote', step: 1, title: 'Place your first quote', text: 'Choose the price you would buy at (bid), the price you would sell at (ask) and a size, then press Submit quote. The difference between the two prices, the spread, is what you can earn.' };
  if (filled) return { id: 'filled', step: 4, title: 'Keep both sides working', text: 'You have traded. Check your inventory, then quote both sides again around the current midpoint and keep playing rounds until the session ends.' };
  if (now === 0) return { id: 'advance', step: 2, title: 'Let the market move', text: 'Your orders are waiting in the market. Press Play one round to move time forward by 10 seconds.' };
  if (openOrders === 0) return { id: 'requote', step: 3, title: 'Place a quote again', text: 'You have no open orders, so nobody can trade with you. Press Center on market if it is available, then Submit quote.' };
  return { id: 'wait', step: 3, title: 'Wait for a fill, or improve your price', text: 'Nobody has accepted your prices yet. That is normal. Play another round, or cancel your orders and quote closer to the midpoint.' };
}
