import { useState } from 'react';
import { Button, NumberInput, parseIntegerInput } from '../../../shared/ui';
import { queueOrders, traceOrder, type BookRow, type OrderTrace } from './orderTrace';

const n = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 });
const units = (q: number) => `${q} ${q === 1 ? 'unit' : 'units'}`;

function BookTable({ caption, rows, showQueue }: { readonly caption: string; readonly rows: readonly BookRow[]; readonly showQueue: boolean }) {
  return (
    <table className="trace-book">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Side</th>
          <th scope="col">Price (ticks)</th>
          <th scope="col">Size</th>
          {showQueue && <th scope="col">Queue, first in line first</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={`${r.side}-${r.priceTicks}`} className={r.side === 'sell' ? 'trace-ask' : 'trace-bid'}>
            <td>{r.side === 'sell' ? 'Ask' : 'Bid'}</td>
            <td>{n(r.priceTicks)}</td>
            <td>{r.quantity}</td>
            {showQueue && <td>{r.owners.join(', ')}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function summary(t: OrderTrace, side: 'buy' | 'sell', limit: number | undefined): string {
  const verb = side === 'buy' ? 'bought' : 'sold';
  const parts: string[] = [];
  if (t.filled === 0) parts.push(limit === undefined ? 'Nothing traded: the book was empty on that side.' : `Nothing traded: no resting order was at ${n(limit)} ticks or better, so the order does not cross.`);
  else {
    const avg = t.totalTicks / t.filled;
    parts.push(`The new order ${verb} ${units(t.filled)} for ${n(t.totalTicks)} ticks in total, an average of ${n(avg)} ticks per unit` + (avg === t.bestTicks ? ', all at the best price.' : `, ${n(Math.abs(avg - t.bestTicks))} ticks per unit worse than the best price of ${n(t.bestTicks)}.`));
  }
  if (t.expired > 0) parts.push(`The book ran out: the other ${units(t.expired)} expired unfilled, because a market order never waits.`);
  if (t.rested > 0 && limit !== undefined) parts.push(`The other ${units(t.rested)} could not trade at ${n(limit)} or better, so ${t.rested === 1 ? 'it now rests' : 'they now rest'} in the book as a ${side === 'buy' ? 'bid' : 'ask'} at ${n(limit)} ticks.`);
  return parts.join(' ');
}

/**
 * Send one order into a fixed book and follow every trade (TASK-3.2, 3.3).
 * `book: 'queue'` shows three sellers waiting at the same price, one of them you.
 */
export function OrderTraceLab({ size, limitTicks, book = 'levels' }: { readonly size: number; readonly limitTicks?: number | undefined; readonly book?: 'levels' | 'queue' | undefined }) {
  const queue = book === 'queue';
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [type, setType] = useState<'market' | 'limit'>(limitTicks === undefined ? 'market' : 'limit');
  const [rawSize, setRawSize] = useState(String(size));
  const [rawLimit, setRawLimit] = useState(String(limitTicks ?? 10_003));
  const [youFirst, setYouFirst] = useState(false);
  const [canceled, setCanceled] = useState(false);
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setCanceled(false);
  };
  const q = parseIntegerInput(rawSize, { min: 1, max: 20 });
  const l = parseIntegerInput(rawLimit, { min: 9_990, max: 10_010 });
  const limit = type === 'limit' && l.ok ? l.value : undefined;
  const valid = q.ok && (type === 'market' || l.ok);
  const trace = valid && q.ok ? traceOrder({ side, quantity: q.value, ...(limit === undefined ? {} : { limitTicks: limit }) }, queue ? queueOrders(youFirst) : undefined) : null;
  const yours = trace?.fills.filter((f) => f.owner === 'You').reduce((s, f) => s + f.quantity, 0) ?? 0;
  return (
    <div className="lab" role="group" aria-label="Order trace">
      <fieldset className="lab-inputs">
        <legend>A trader sends a new order to</legend>
        <label>
          <input type="radio" name="trace-side" checked={side === 'buy'} onChange={() => change(setSide)('buy')} /> buy
        </label>
        <label>
          <input type="radio" name="trace-side" checked={side === 'sell'} onChange={() => change(setSide)('sell')} /> sell
        </label>
      </fieldset>
      <fieldset className="lab-inputs">
        <legend>Order type</legend>
        <label>
          <input type="radio" name="trace-type" checked={type === 'market'} onChange={() => change(setType)('market')} /> market
        </label>
        <label>
          <input type="radio" name="trace-type" checked={type === 'limit'} onChange={() => change(setType)('limit')} /> limit
        </label>
      </fieldset>
      <div className="lab-inputs">
        <NumberInput label="Order size (units)" value={rawSize} min={1} max={20} step={1} onChange={change(setRawSize)} />
        {type === 'limit' && <NumberInput label="Limit price (ticks)" hint={side === 'buy' ? 'The most the buyer will pay.' : 'The least the seller will accept.'} value={rawLimit} min={9_990} max={10_010} step={1} onChange={change(setRawLimit)} />}
      </div>
      {queue && (
        <label className="lab-inputs">
          <input type="checkbox" checked={youFirst} onChange={(e) => change(setYouFirst)(e.target.checked)} /> My sell order at 10,002 arrived before Trader A's
        </label>
      )}
      {trace !== null && <BookTable caption="The book before the order" rows={trace.before} showQueue={queue} />}
      <div role="status" className="lab-result">
        {trace === null ? (
          <p>{!q.ok ? 'Enter a size from 1 to 20 units.' : 'Enter a limit price from 9,990 to 10,010 ticks.'}</p>
        ) : (
          <>
            <ol>
              {trace.fills.map((f, i) => (
                <li key={i}>
                  {units(f.quantity)} at {n(f.priceTicks)} ticks{queue ? ` from ${f.owner === 'You' ? 'you' : f.owner}` : ''}
                </li>
              ))}
            </ol>
            <p>{summary(trace, side, limit)}</p>
            {queue && side === 'buy' && <p>{yours > 0 ? `Your sell order traded ${units(yours)}.` : 'Your sell order did not trade: the orders ahead of it in the queue absorbed the buy.'}</p>}
            {canceled && <p>You cancelled the resting {units(trace.rested)}. Cancelling removes it from the book; nothing else changes.</p>}
          </>
        )}
      </div>
      {trace !== null && <BookTable caption={canceled ? 'The book after the cancel' : 'The book after the order'} rows={canceled ? trace.afterCancel : trace.after} showQueue={queue} />}
      {trace !== null && trace.rested > 0 && !canceled && (
        <Button variant="secondary" onClick={() => setCanceled(true)}>
          Cancel the resting {units(trace.rested)}
        </Button>
      )}
    </div>
  );
}
