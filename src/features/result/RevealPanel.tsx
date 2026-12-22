import type { RunReveal } from '../../core/sim';
import { Panel } from '../../shared/ui';
import { clockText } from '../market/series';
import { COUNTERPARTY_LABEL, hiddenEdge, hiddenMove, informedTraderRules, summarizeReveal } from './reveal';

const ticks = (n: number) => `${n > 0 ? '+' : ''}${Number.isInteger(n) ? n : n.toFixed(1)}`;

/** What was hidden during the run, shown only after it ends (TASK-4.3.3). */
export function RevealPanel({ reveal, informedTrader }: { readonly reveal: RunReveal; readonly informedTrader: boolean }) {
  const s = summarizeReveal(reveal);
  return (
    <Panel title="What was hidden during the run">
      <p>
        The market had a hidden value{informedTrader ? ' that only the informed trader could see' : ''}. It started at {s.startTicks} ticks, ranged from {s.lowTicks} to {s.highTicks} and ended at {s.endTicks}. You saw only its effects: trades and the public price.
      </p>
      {informedTrader && <p>How the informed trader played: {informedTraderRules()}</p>}
      {reveal.privateNews.length > 0 && (
        <ul>
          {reveal.privateNews.map((n) => {
            const m = hiddenMove(reveal, n.at);
            return (
              <li key={`${n.at}-${n.headline}`}>
                At {clockText(n.at)}, hidden news: <q>{n.headline}</q>. The hidden value moved from {m.before} to {m.after} ticks.
              </li>
            );
          })}
        </ul>
      )}
      {reveal.myFills.length === 0 ? (
        <p>You had no fills, so nobody traded with you, informed or not.</p>
      ) : (
        <>
          <p>
            {s.informedFills === 0
              ? 'None of your fills was with the informed trader.'
              : `${s.informedFills} of your ${reveal.myFills.length} fills ${s.informedFills === 1 ? 'was' : 'were'} with the informed trader, at ${ticks(s.informedEdge ?? 0)} ticks on average against the hidden value.`}{' '}
            {s.otherEdge !== null && `Your other fills averaged ${ticks(s.otherEdge)} ticks.`} Plus is in your favor.
          </p>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Your fills with hidden information">
            <table>
              <caption>Your fills, with who traded and the hidden value at that moment</caption>
              <thead>
                <tr>
                  <th scope="col">Fill</th>
                  <th scope="col">Time</th>
                  <th scope="col">You</th>
                  <th scope="col">Price</th>
                  <th scope="col">Other side</th>
                  <th scope="col">Hidden value</th>
                  <th scope="col">Against hidden value</th>
                </tr>
              </thead>
              <tbody>
                {reveal.myFills.map((f) => (
                  <tr key={f.fillId}>
                    <th scope="row">{f.fillId}</th>
                    <td>{clockText(f.at)}</td>
                    <td>
                      {f.playerBought ? 'Bought' : 'Sold'} {f.quantity}
                    </td>
                    <td>{f.priceTicks}</td>
                    <td>{COUNTERPARTY_LABEL[f.counterparty]}</td>
                    <td>{f.fairValueTicks}</td>
                    <td>{ticks(hiddenEdge(f) * f.quantity)} ticks</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Panel>
  );
}
