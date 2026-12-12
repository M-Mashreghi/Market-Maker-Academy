import { Panel } from '../../shared/ui';

/**
 * Quick-start explainer on the Play screen (TASK-2.2.1): what one round asks
 * of the player, in three steps, before any mode is chosen.
 */
export function QuickStart() {
  return (
    <Panel title="How a round works">
      <ol className="quick-start">
        <li>
          <strong>Quote both sides.</strong> Set a bid (the price you will buy at), an ask (the price you will sell at)
          and a size.
        </li>
        <li>
          <strong>Let the market move.</strong> Simulated traders arrive; some trade with your quotes, some do not.
          Every fill changes your cash and inventory.
        </li>
        <li>
          <strong>Read the debrief.</strong> See each fill, your final cash and inventory, and what to try next.
        </li>
      </ol>
      <p className="muted">
        The market is synthetic and seeded, so the same run can be replayed exactly. No account, no real money.
      </p>
    </Panel>
  );
}
