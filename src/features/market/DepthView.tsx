import type { Fill, PublicRunView } from '../../core/types';
import { priceUsd } from '../../shared/format';
import { Panel } from '../../shared/ui';
import { depthOf, summarizeDepth, type DepthRow } from './depth';
import { playerBought } from './PriceChart';
import { clockText } from './series';

const RECENT_FILLS = 3;

/**
 * Market depth (TASK-2.4.2 to 2.4.4): every price level the engine reports,
 * its total quantity, and how much of it is the player's. A real table, so
 * the numbers never depend on the bars or on color.
 */
export function DepthView({ view, tickValueMinor = 1 }: { readonly view: PublicRunView; readonly tickValueMinor?: number }) {
  const depth = depthOf(view);
  const recent = view.myFills.slice(-RECENT_FILLS).reverse();
  return (
    <Panel title="Market depth">
      <p>{summarizeDepth(depth)}</p>
      <div className="depth">
        <DepthTable caption="Asks: sell orders, lowest price first" side="ask" rows={depth.asks} none="No sell orders" tickValueMinor={tickValueMinor} />
        <DepthTable caption="Bids: buy orders, highest price first" side="bid" rows={depth.bids} none="No buy orders" tickValueMinor={tickValueMinor} />
      </div>
      <h3>Your latest fills</h3>
      {recent.length === 0 ? <p className="muted">None yet.</p> : <ul>{recent.map((f) => <li key={f.id}>{fillText(f, tickValueMinor)}</li>)}</ul>}
    </Panel>
  );
}

function fillText(f: Fill, tickValueMinor: number): string {
  return `${clockText(f.at)}: you ${playerBought(f) ? 'bought' : 'sold'} ${f.quantity} at ${f.priceTicks} ticks (${priceUsd(f.priceTicks, tickValueMinor)} each)`;
}

function DepthTable({ caption, side, rows, none, tickValueMinor }: { readonly caption: string; readonly side: 'bid' | 'ask'; readonly rows: readonly DepthRow[]; readonly none: string; readonly tickValueMinor: number }) {
  // Each table scrolls on its own when narrow (large text, a phone, wider fonts), as a named region a keyboard
  // can focus and scroll (WCAG 2.1.1); the grid around them never scrolls.
  return (
    <div className="table-scroll table-scroll--full" tabIndex={0} role="region" aria-label={caption}>
    <table>
      <caption>{caption}</caption>
      <thead>
        <tr><th scope="col">Price (ticks)</th><th scope="col">In dollars</th><th scope="col">Quantity</th><th scope="col">Yours</th></tr>
      </thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={4}>{none}</td></tr>}
        {rows.map((r) => (
          <tr key={r.priceTicks} className={r.mine > 0 ? 'depth__mine' : undefined}>
            <th scope="row">{r.priceTicks}{r.isBest && <strong> Best</strong>}</th>
            <td className="depth__usd">{priceUsd(r.priceTicks, tickValueMinor)}</td>
            <td className="depth__quantity">
              <span className={`depth__bar depth__bar--${side}`} style={{ width: `${Math.round(r.share * 100)}%` }} aria-hidden="true" />
              {r.quantity}
            </td>
            <td>{r.mine > 0 ? r.mine : 'none'}</td>
          </tr>
        ))}
      </tbody>
    </table>
    </div>
  );
}
