import type { ReactNode } from 'react';
import { exposureSummary } from '../../core/sim';
import type { DomainEvent, PublicRunView, ScenarioDefinition } from '../../core/types';
import { Feedback, Panel } from '../../shared/ui';
import { accountValue, money, riskAlerts, signedMoney } from './account';
import { Term } from './Term';

export interface AccountPanelProps {
  readonly view: PublicRunView;
  readonly events: readonly DomainEvent[];
  readonly scenario: ScenarioDefinition;
}

/** Cash, inventory, mark price, equity and risk alerts (TASK-2.6.2, 2.6.4). */
export function AccountPanel({ view, events, scenario }: AccountPanelProps) {
  const { portfolio: p } = view;
  const limits = { maxAbsInventory: scenario.portfolio.maxAbsInventory, shortAllowed: scenario.portfolio.shortAllowed };
  const s = exposureSummary(view, limits);
  const value = accountValue(view, events, scenario);
  const alerts = riskAlerts(view, scenario);
  const floor = limits.shortAllowed ? -limits.maxAbsInventory : 0;
  return (
    <Panel title="Your account">
      <dl className="mode-facts">
        <Row name="Cash" help="Money in your account. It changes only when an order fills or a fee is charged.">
          {money(p.cashMinor)}
          {p.reservedCashMinor > 0 && <span className="muted"> ({money(s.freeCashMinor)} free, {money(p.reservedCashMinor)} reserved by open buy orders)</span>}
        </Row>
        <Row name="Inventory" help="Units you own. A negative number means you sold units you do not have and must buy back.">
          {p.position} units
          {p.reservedPosition > 0 && <span className="muted"> ({s.freeInventory} free, {p.reservedPosition} reserved by open sell orders)</span>}
          <span className="muted"> · allowed {floor} to {limits.maxAbsInventory}</span>
        </Row>
        <Row name="Mark price" help="The public price used to value your units. It is not a hidden or 'true' value, and you may not be able to trade at it.">
          {value.mark.ticks} ticks <span className="muted">({value.mark.source})</span>
        </Row>
        <Row name="Equity" help="Cash plus your inventory valued at the mark price. It moves with the mark even when you do not trade.">
          {money(value.equityMinor)}
        </Row>
        <Row name="Profit or loss" help="Equity now minus equity at the start, with all fees included.">
          {signedMoney(value.pnlMinor)}
        </Row>
        <Row name="Fees paid" help="Fees are charged once, when an order fills, and are already taken out of your cash.">
          {money(p.feesPaidMinor)}
        </Row>
      </dl>
      {alerts.map((a) => (
        <Feedback key={a.id} tone="warning">
          {a.text}
        </Feedback>
      ))}
    </Panel>
  );
}

function Row({ name, help, children }: { readonly name: string; readonly help: string; readonly children: ReactNode }) {
  return (
    <div>
      <dt>
        <Term name={name}>{help}</Term>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}
