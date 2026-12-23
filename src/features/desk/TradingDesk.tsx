import { useMemo, useState } from 'react';
import type { GameAdapter } from '../../app/adapter';
import { submitQuote, type QuoteOutcome } from '../../app/gameAdapter';
import type { FeeSchedule } from '../../core/portfolio/ledger';
import { explainRejection, exposureSummary } from '../../core/sim';
import type { OrderId, PublicRunView, RunStatus, ScenarioDefinition } from '../../core/types';
import { Button, Feedback, Panel, singleClick } from '../../shared/ui';
import { analyzeQuote, initialDraft } from './quote';
import { QuoteEditor } from './QuoteEditor';
import { QuoteProblems } from './QuoteProblems';
import { QuoteSummary } from './QuoteSummary';

export interface TradingDeskProps {
  readonly adapter: GameAdapter;
  readonly view: PublicRunView;
  readonly scenario: ScenarioDefinition;
  readonly fees?: FeeSchedule | undefined;
}

interface Submitted {
  readonly outcome: QuoteOutcome;
  readonly bid: number;
  readonly ask: number;
  readonly size: number;
}

/**
 * The player's working area on the trading desk (TASK-2.3): edit a quote,
 * see its numbers and problems, then submit it. Submit is disabled while any
 * problem blocks the quote; the orders sent carry exactly the prices and size
 * shown in the fields. Engine rejections are reported with the engine's own
 * reason and the player's own numbers.
 */
export function TradingDesk({ adapter, view, scenario, fees }: TradingDeskProps) {
  const [draft, setDraft] = useState(() => initialDraft(view, scenario.asset.initialMidTicks));
  const [quoteNumber, setQuoteNumber] = useState(1);
  const [submitted, setSubmitted] = useState<Submitted | null>(null);
  const analysis = useMemo(() => analyzeQuote(draft, { view, scenario, fees }), [draft, view, scenario, fees]);
  const canSubmit = analysis.numbers !== null && analysis.blocking.length === 0 && view.status === 'running';

  const submit = () => {
    const n = analysis.numbers;
    if (!canSubmit || n === null) return;
    const outcome = submitQuote(adapter, n, quoteNumber);
    setQuoteNumber(quoteNumber + 1);
    setSubmitted({ outcome, ...n });
  };

  return (
    <>
      <QuoteEditor draft={draft} onChange={setDraft} marketMid={analysis.marketMid} />
      <QuoteSummary analysis={analysis} maxAbsInventory={scenario.portfolio.maxAbsInventory} shortAllowed={scenario.portfolio.shortAllowed} />
      <QuoteProblems analysis={analysis} id="quote-problems" />
      <p>
        <Button onClick={singleClick(submit)} disabled={!canSubmit} aria-describedby="quote-problems desk-closed">
          Submit quote
        </Button>
      </p>
      <p id="desk-closed">{CLOSED_REASON[view.status]}</p>
      {submitted !== null && <SubmitResult submitted={submitted} view={view} scenario={scenario} latencyMs={adapter.getSnapshot().latencyMs} />}
      <OpenOrders adapter={adapter} view={view} />
    </>
  );
}

/** Why orders are refused right now, whatever the quote says. */
const CLOSED_REASON: Partial<Record<RunStatus, string>> = {
  paused: 'The clock is paused. Resume it, or play one round, to place orders.',
  finished: 'The session is over, so no more orders are accepted.',
};

function SubmitResult({ submitted, view, scenario, latencyMs }: { readonly submitted: Submitted; readonly view: PublicRunView; readonly scenario: ScenarioDefinition; readonly latencyMs: number }) {
  const { outcome, bid, ask, size } = submitted;
  if (outcome.placed && latencyMs > 0) {
    return (
      <Feedback tone="info">
        Quote sent: buy {size} at {bid} ticks and sell {size} at {ask} ticks. It reaches the market {latencyMs / 1_000} seconds after you sent it; see Orders on their way.
      </Feedback>
    );
  }
  if (outcome.placed) {
    return (
      <Feedback tone="success">
        Quote placed: buy {size} at {bid} ticks and sell {size} at {ask} ticks.
      </Feedback>
    );
  }
  const reason = explainRejection(outcome.rejection, exposureSummary(view, exposureLimits(scenario)));
  return (
    <Feedback tone="error">
      Quote not placed: the {outcome.side} was rejected. {reason}
      {outcome.bidCanceled ? ' Your bid from this quote was canceled, so nothing is left half-placed.' : ''}
    </Feedback>
  );
}

function exposureLimits(scenario: ScenarioDefinition) {
  return { maxAbsInventory: scenario.portfolio.maxAbsInventory, shortAllowed: scenario.portfolio.shortAllowed };
}

/** Open orders with cancel buttons (TASK-2.6.1). Canceling releases the cash or units an order reserves. */
function OpenOrders({ adapter, view }: { readonly adapter: GameAdapter; readonly view: PublicRunView }) {
  const [message, setMessage] = useState<string | null>(null);
  const running = view.status === 'running';
  const cancel = (ids: readonly OrderId[]) => {
    const failed = ids.filter((orderId) => adapter.dispatch({ kind: 'cancel', orderId }) !== null);
    setMessage(failed.length > 0 ? `Could not cancel ${failed.join(', ')}: no longer open.` : `Canceled ${ids.join(' and ')}.`);
  };
  return (
    <Panel title="Your open orders">
      {view.myOrders.length === 0 ? (
        <p>No open orders.</p>
      ) : (
        <ul className="open-orders">
          {view.myOrders.map((o) => (
            <li key={o.id}>
              {o.side === 'buy' ? 'Buy' : 'Sell'} {o.remaining} of {o.quantity} at {o.kind === 'limit' ? `${o.priceTicks} ticks` : 'market'} <span className="muted">({o.id})</span>
              <Button variant="secondary" disabled={!running} aria-label={`Cancel order ${o.id}`} onClick={singleClick(() => cancel([o.id]))}>
                Cancel
              </Button>
            </li>
          ))}
        </ul>
      )}
      {view.myOrders.length > 1 && (
        <Button variant="secondary" disabled={!running} onClick={singleClick(() => cancel(view.myOrders.map((o) => o.id)))}>
          Cancel all {view.myOrders.length} orders
        </Button>
      )}
      <p role="status">{message}</p>
    </Panel>
  );
}
