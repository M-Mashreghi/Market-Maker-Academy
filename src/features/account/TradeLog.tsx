import { useEffect, useMemo, useRef, useState } from 'react';
import type { MarketSample } from '../../app/adapter';
import type { DomainEvent, ScenarioDefinition } from '../../core/types';
import { Button, Panel } from '../../shared/ui';
import { clockText } from '../market/series';
import { fillRows, money, signed, signedMoney } from './account';
import { timeline } from './timeline';

export interface TradeLogProps {
  readonly events: readonly DomainEvent[];
  readonly samples: readonly MarketSample[];
  readonly scenario: ScenarioDefinition;
  /** Show and focus this event; pass a new object to ask again. */
  readonly request?: EventRequest | null;
}

export interface EventRequest {
  readonly seq: number;
}

const SHOWN = 20;

/** Every fill with its effect and source order, then the full event log (TASK-2.6.1, 2.6.3, 2.6.5). */
export function TradeLog({ events, samples, scenario, request = null }: TradeLogProps) {
  const rows = useMemo(() => fillRows(events, scenario), [events, scenario]);
  const items = useMemo(() => timeline(events, samples, scenario), [events, samples, scenario]);
  const [others, setOthers] = useState(true);
  const [all, setAll] = useState(false);
  const [target, setTarget] = useState<EventRequest | null>(null);
  const [handled, setHandled] = useState<EventRequest | null>(null);
  if (request !== null && request !== handled) {
    setHandled(request);
    setAll(true);
    setTarget(request);
  }
  const list = useRef<HTMLOListElement>(null);

  // After "Show order": the row is in the list by now, so move focus to it.
  useEffect(() => {
    if (target !== null) list.current?.querySelector<HTMLElement>(`[data-seq="${target.seq}"]`)?.focus();
  }, [target]);

  const visible = (others ? items : items.filter((i) => i.who !== 'Other traders')).slice().reverse();
  const shown = all ? visible : visible.slice(0, SHOWN);
  const showOrder = (seq: number) => {
    setAll(true);
    setTarget({ seq });
  };

  return (
    <>
      <Panel title="Your fills">
        {rows.length === 0 ? (
          <p>No fills yet. A fill happens when another trader accepts your price.</p>
        ) : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Fill table">
            <table>
              <caption>Newest first. Cash and inventory changes are exact, fees included.</caption>
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Trade</th>
                  <th scope="col">Price (ticks)</th>
                  <th scope="col">Fee</th>
                  <th scope="col">Cash change</th>
                  <th scope="col">Inventory</th>
                  <th scope="col">From order</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice().reverse().map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{clockText(r.at)}</th>
                    <td>{r.side === 'buy' ? 'Bought' : 'Sold'} {r.quantity}</td>
                    <td>{r.priceTicks}</td>
                    <td>{money(r.feeMinor)}</td>
                    <td>{signedMoney(r.cashDeltaMinor)}</td>
                    <td>{signed(r.positionDelta)} to {r.positionAfter}</td>
                    <td>
                      {r.orderSeq === null ? r.orderId : (
                        <button type="button" className="text-button" aria-label={`Show order ${r.orderId} in the event log`} onClick={() => showOrder(r.orderSeq as number)}>
                          {r.orderId}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      <Panel title="Event log">
        <p>
          <label className="check">
            <input type="checkbox" checked={others} onChange={(e) => setOthers(e.target.checked)} /> Show trades between other traders
          </label>
        </p>
        <ol ref={list} className="event-log" aria-label="Events, newest first">
          {shown.map((i) => (
            <li key={i.key} data-seq={i.seq ?? undefined} tabIndex={-1} className={i.who === 'You' ? 'event-log__you' : undefined}>
              <span className="event-log__time">{clockText(i.at)}</span> {i.who !== 'You' && <strong>{i.who} </strong>}{i.text}
              {i.seq !== null && <span className="muted"> Event {i.seq}</span>}
            </li>
          ))}
        </ol>
        {visible.length > SHOWN && (
          <Button variant="secondary" onClick={() => setAll(!all)}>
            {all ? `Show the latest ${SHOWN} only` : `Show all ${visible.length} events`}
          </Button>
        )}
      </Panel>
    </>
  );
}
