import type { RunSnapshot } from '../../app/adapter';
import { Feedback, Panel } from '../../shared/ui';
import { clockText } from '../market/series';

/** Delayed commands (TASK-4.5.3): what is on its way, and the market's answer to the last one that arrived. */
export function OnTheWay({ snapshot }: { readonly snapshot: RunSnapshot }) {
  const { latencyMs, pending, delivered, dropped } = snapshot;
  if (latencyMs === 0) return null;
  const last = delivered[delivered.length - 1];
  return (
    <Panel title="Orders on their way">
      <p className="muted">
        Every order and cancel takes {latencyMs / 1_000} seconds of simulated time to reach the market. Other traders here have no delay. This is a simplified model: real network delays vary from message to message.
      </p>
      {pending.length === 0 ? (
        <p>Nothing on the way.</p>
      ) : (
        <ol aria-label="Commands on the way">
          {pending.map((p) => (
            <li key={p.number}>
              {describe(p.action)}: sent at {clockText(p.sentAt)}, arrives at {clockText(p.dueAt)}.
            </li>
          ))}
        </ol>
      )}
      {last !== undefined && last.rejection !== null && (
        <Feedback tone="error">
          Your {describe(last.action)} sent at {clockText(last.sentAt)} arrived at {clockText(last.dueAt)} and was rejected: {last.rejection.message}
        </Feedback>
      )}
      {dropped.length > 0 && <p>{dropped.length} {dropped.length === 1 ? 'command was' : 'commands were'} still on the way when the session ended.</p>}
    </Panel>
  );
}

function describe(action: RunSnapshot['pending'][number]['action']): string {
  if (action.kind === 'cancel') return `cancel of ${action.orderId}`;
  if (action.kind === 'place_market') return `market ${action.side} of ${action.quantity}`;
  if (action.kind === 'place_limit') return `${action.side} ${action.quantity} at ${action.priceTicks} ticks (${action.orderId})`;
  return action.kind;
}
