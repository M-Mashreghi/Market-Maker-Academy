import type { Fill } from './fill';
import type { Order } from './order';
import type { DomainRejection } from './errors';
import type { ActorId, EventSeq, OrderId, PriceTicks, VirtualTimeMs } from './units';

/**
 * Who may see an event before the run's authorized reveal:
 * - `public`: every actor and the player view.
 * - `actor`: only `actorId` (for example the player's own rejection).
 * - `private`: engine-only (latent fair value, informed signals); revealed
 *   after finish only when the scenario's revealPolicy allows it.
 */
export type Visibility =
  | { readonly scope: 'public' }
  | { readonly scope: 'actor'; readonly actorId: ActorId }
  | { readonly scope: 'private' };

interface EventBase {
  readonly seq: EventSeq;
  readonly at: VirtualTimeMs;
  readonly visibility: Visibility;
}

export type DomainEvent =
  | (EventBase & { readonly type: 'run_started'; readonly scenarioId: string; readonly scenarioVersion: number })
  | (EventBase & { readonly type: 'order_accepted'; readonly order: Order })
  | (EventBase & { readonly type: 'order_rejected'; readonly actorId: ActorId; readonly rejection: DomainRejection })
  | (EventBase & { readonly type: 'order_canceled'; readonly orderId: OrderId; readonly actorId: ActorId })
  | (EventBase & { readonly type: 'order_expired'; readonly orderId: OrderId; readonly unfilled: number })
  | (EventBase & { readonly type: 'fill'; readonly fill: Fill })
  | (EventBase & { readonly type: 'fair_value_update'; readonly fairValueTicks: PriceTicks })
  | (EventBase & { readonly type: 'news'; readonly headline: string })
  | (EventBase & { readonly type: 'run_finished'; readonly markTicks: PriceTicks });

export type DomainEventType = DomainEvent['type'];

/**
 * Canonical ordering key for the event queue:
 * (virtual timestamp, priority class, monotonic sequence). Lower sorts first.
 */
export interface EventOrderKey {
  readonly at: VirtualTimeMs;
  readonly priorityClass: number;
  readonly seq: EventSeq;
}
