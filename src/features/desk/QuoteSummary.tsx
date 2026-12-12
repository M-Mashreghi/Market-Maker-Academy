import { Panel } from '../../shared/ui';
import { money, type QuoteAnalysis } from './quote';

const ticks = (n: number | null, empty = 'Not available') => (n === null ? empty : `${n} ticks`);
const signedTicks = (n: number) => (n > 0 ? `+${n} ticks (leans toward buying)` : n < 0 ? `${n} ticks (leans toward selling)` : '0 ticks (centered)');

/**
 * Quote numbers before submission (TASK-2.3.2): market and quote midpoints,
 * spread and skew in ticks, and the projected exposure: cash the bid would
 * reserve (fee included) against free cash, and the position after either
 * side fills against the limit. Signs and words carry meaning, never color.
 */
export function QuoteSummary({ analysis, maxAbsInventory, shortAllowed }: { readonly analysis: QuoteAnalysis; readonly maxAbsInventory: number; readonly shortAllowed: boolean }) {
  const a = analysis;
  const floor = shortAllowed ? -maxAbsInventory : 0;
  return (
    <Panel title="Quote check">
      <dl className="mode-facts">
        <div>
          <dt>Market midpoint</dt>
          <dd>{a.marketMid === null ? 'Not available: one side of the book is empty' : `${a.marketMid} ticks (best bid ${a.bestBid}, best ask ${a.bestAsk})`}</dd>
        </div>
        <div>
          <dt>Your midpoint</dt>
          <dd>{ticks(a.quoteMid, 'Enter both prices')}</dd>
        </div>
        <div>
          <dt>Your spread</dt>
          <dd>{ticks(a.spread, 'Enter both prices')}</dd>
        </div>
        <div>
          <dt>Skew from market</dt>
          <dd>{a.skew === null ? 'Not available' : signedTicks(a.skew)}</dd>
        </div>
        <div>
          <dt>Cash the bid reserves</dt>
          <dd>
            {a.bidReservationMinor === null
              ? 'Enter a valid bid and size'
              : `${money(a.bidReservationMinor)} of ${money(a.summary.freeCashMinor)} free (price × size plus the highest possible fee)`}
          </dd>
        </div>
        <div>
          <dt>Position if your bid fills</dt>
          <dd>{a.positionIfBidFills === null ? 'Enter a valid size' : `${a.positionIfBidFills} units (limit ${maxAbsInventory})`}</dd>
        </div>
        <div>
          <dt>Position if your ask fills</dt>
          <dd>{a.positionIfAskFills === null ? 'Enter a valid size' : `${a.positionIfAskFills} units (lowest allowed ${floor})`}</dd>
        </div>
      </dl>
    </Panel>
  );
}
