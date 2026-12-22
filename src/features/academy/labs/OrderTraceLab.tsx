import { useState } from 'react';
import { NumberInput, parseIntegerInput } from '../../../shared/ui';
import { LESSON_BOOK, traceMarketOrder } from './orderTrace';

const n = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 3 });

/** Send one customer market order into a fixed book and follow every trade (TASK-3.2). */
export function OrderTraceLab({ size }: { readonly size: number }) {
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [raw, setRaw] = useState(String(size));
  const q = parseIntegerInput(raw, { min: 1, max: 20 });
  const trace = q.ok ? traceMarketOrder(side, q.value) : null;
  return (
    <div className="lab" role="group" aria-label="Order trace">
      <table className="trace-book">
        <caption>The book before the order (resting orders from other traders)</caption>
        <thead>
          <tr>
            <th scope="col">Bids: price (ticks)</th>
            <th scope="col">Size</th>
            <th scope="col">Asks: price (ticks)</th>
            <th scope="col">Size</th>
          </tr>
        </thead>
        <tbody>
          {LESSON_BOOK.bids.map((b, i) => (
            <tr key={b.priceTicks}>
              <td>{n(b.priceTicks)}</td>
              <td>{b.quantity}</td>
              <td>{n(LESSON_BOOK.asks[i]?.priceTicks ?? 0)}</td>
              <td>{LESSON_BOOK.asks[i]?.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <fieldset className="lab-inputs">
        <legend>The customer sends a market order to</legend>
        <label>
          <input type="radio" name="trace-side" checked={side === 'buy'} onChange={() => setSide('buy')} /> buy
        </label>
        <label>
          <input type="radio" name="trace-side" checked={side === 'sell'} onChange={() => setSide('sell')} /> sell
        </label>
      </fieldset>
      <NumberInput label="Order size (units)" value={raw} min={1} max={20} step={1} onChange={setRaw} />
      <div role="status" className="lab-result">
        {trace === null ? (
          <p>Enter a size from 1 to 20 units.</p>
        ) : (
          <>
            <ol>
              {trace.fills.map((f) => (
                <li key={f.priceTicks}>
                  {f.quantity} {f.quantity === 1 ? 'unit' : 'units'} at {n(f.priceTicks)} ticks
                </li>
              ))}
            </ol>
            <p>
              The customer {side === 'buy' ? 'bought' : 'sold'} {trace.filled} {trace.filled === 1 ? 'unit' : 'units'} for {n(trace.totalTicks)} ticks in total, an average of {n(trace.totalTicks / trace.filled)} ticks per unit
              {trace.totalTicks / trace.filled === trace.bestTicks ? ', all at the best price.' : `, ${n(Math.abs(trace.totalTicks / trace.filled - trace.bestTicks))} ticks per unit worse than the best price of ${n(trace.bestTicks)}.`}
              {trace.expired > 0 && ` The book ran out: the other ${trace.expired} ${trace.expired === 1 ? 'unit' : 'units'} expired unfilled, because a market order never waits.`}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
