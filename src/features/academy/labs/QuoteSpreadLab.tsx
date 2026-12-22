import { useState } from 'react';
import { NumberInput, parseIntegerInput } from '../../../shared/ui';

const MAX = 1_000_000;
const group = (n: number) => n.toLocaleString('en-US');
/** One tick is one cent in the standard scenarios. */
const cash = (ticks: number) => (ticks / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

/** Spread and midprice from two quotes, recomputed as you type (TASK-3.1.4). */
export function QuoteSpreadLab({ bidTicks, askTicks }: { readonly bidTicks: number; readonly askTicks: number }) {
  const [bid, setBid] = useState(String(bidTicks));
  const [ask, setAsk] = useState(String(askTicks));
  const b = parseIntegerInput(bid, { min: 1, max: MAX });
  const a = parseIntegerInput(ask, { min: 1, max: MAX });
  let result: string;
  if (!b.ok || !a.ok) result = 'Enter two whole numbers of ticks to see the spread and the midprice.';
  else if (b.value >= a.value) result = `The game refuses this quote: your bid (${group(b.value)}) must be below your ask (${group(a.value)}), or you would buy high and sell low.`;
  else {
    const spread = a.value - b.value;
    const twiceMid = a.value + b.value;
    const mid = twiceMid % 2 === 0 ? `${group(twiceMid / 2)} ticks` : `${group((twiceMid - 1) / 2)}.5 ticks, halfway between two ticks`;
    result = `Spread: ${group(spread)} ticks (${cash(spread)} in cash). Midprice: ${mid} (${cash(twiceMid / 2)}).`;
  }
  return (
    <div className="lab" role="group" aria-label="Spread calculator">
      <div className="lab-inputs">
        <NumberInput label="Bid (ticks)" hint="The price at which you offer to buy." value={bid} min={1} max={MAX} step={1} onChange={setBid} />
        <NumberInput label="Ask (ticks)" hint="The price at which you offer to sell." value={ask} min={1} max={MAX} step={1} onChange={setAsk} />
      </div>
      <p role="status" className="lab-result">
        {result}
      </p>
    </div>
  );
}
