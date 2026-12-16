import { Button, NumberInput, Panel } from '../../shared/ui';
import { adjustSpread, centerQuote, parsePrice, parseSize, PRICE_BOUNDS, shiftQuote, SIZE_BOUNDS, type QuoteDraft } from './quote';

export interface QuoteEditorProps {
  readonly draft: QuoteDraft;
  readonly onChange: (draft: QuoteDraft) => void;
  /** Market midpoint in ticks, or null when one side of the book is empty. */
  readonly marketMid: number | null;
}

/**
 * Bid/ask quote editor (TASK-2.3.1): labelled whole-number inputs for the bid
 * price, ask price and size, plus buttons that widen or narrow the spread and
 * shift (skew) the whole quote by one tick. Buttons that cannot act because a
 * price is not valid yet are disabled.
 */
export function QuoteEditor({ draft, onChange, marketMid }: QuoteEditorProps) {
  const apply = (next: QuoteDraft | null) => {
    if (next !== null) onChange(next);
  };
  const pricesValid = adjustSpread(draft, 0) !== null;
  return (
    <Panel title="Your quote">
      <div className="quote-grid">
        <NumberInput
          label="Bid price (ticks)"
          hint="The price you will buy at. Arrow keys change it by 1 tick."
          name="bid"
          value={draft.bid}
          min={PRICE_BOUNDS.min}
          max={PRICE_BOUNDS.max}
          parse={parsePrice}
          step={1}
          onChange={(bid) => onChange({ ...draft, bid })}
        />
        <NumberInput
          label="Ask price (ticks)"
          hint="The price you will sell at. Arrow keys change it by 1 tick."
          name="ask"
          value={draft.ask}
          min={PRICE_BOUNDS.min}
          max={PRICE_BOUNDS.max}
          parse={parsePrice}
          step={1}
          onChange={(ask) => onChange({ ...draft, ask })}
        />
        <NumberInput
          label="Size (units)"
          hint="Units on each side."
          name="size"
          value={draft.size}
          min={SIZE_BOUNDS.min}
          max={SIZE_BOUNDS.max}
          parse={parseSize}
          step={1}
          onChange={(size) => onChange({ ...draft, size })}
        />
      </div>
      <div className="quote-controls" role="group" aria-label="Adjust quote">
        <Button variant="secondary" disabled={!pricesValid} onClick={() => apply(adjustSpread(draft, 1))}>
          Widen spread
        </Button>
        <Button variant="secondary" disabled={!pricesValid} onClick={() => apply(adjustSpread(draft, -1))}>
          Narrow spread
        </Button>
        <Button variant="secondary" disabled={!pricesValid} onClick={() => apply(shiftQuote(draft, 1))}>
          Shift up 1 tick
        </Button>
        <Button variant="secondary" disabled={!pricesValid} onClick={() => apply(shiftQuote(draft, -1))}>
          Shift down 1 tick
        </Button>
        <Button variant="secondary" disabled={!pricesValid || marketMid === null} onClick={() => marketMid !== null && apply(centerQuote(draft, marketMid))}>
          Center on market
        </Button>
      </div>
    </Panel>
  );
}
