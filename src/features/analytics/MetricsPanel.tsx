import type { ReactNode } from 'react';
import { Panel } from '../../shared/ui';
import { money, signedMoney } from '../account/account';
import { clockText } from '../market/series';
import type { Measure, Metrics } from './metrics';

const show = <T,>(m: Measure<T>, render: (v: T) => ReactNode): ReactNode => (m.available ? render(m.value) : <span className="muted">Not available: {m.reason}</span>);
const ticks = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(2)} ticks`;
const percent = (share: number) => `${(share * 100).toFixed(1)}%`;

/** Performance and risk measures with how each is computed (TASK-6.2). */
export function MetricsPanel({ metrics: m }: { readonly metrics: Metrics }) {
  const rows: [string, ReactNode, string][] = [
    [
      'Largest fall in equity',
      show(m.drawdown, (d) => (d.amountMinor === 0 ? 'none: equity never fell below an earlier high' : `${money(d.amountMinor)}${d.shareOfPeak === null ? '' : ` (${percent(d.shareOfPeak)} of the high)`}, from ${clockText(d.peakAt)} to ${clockText(d.troughAt)}`)),
      'Equity is cash plus units at the public price. This is the largest drop from an earlier high to a later low.',
    ],
    ['Largest position', show(m.inventory, (i) => `${i.maxAbsPosition} units`), 'The most units held long or short at any time.'],
    ['Largest change from your starting units', show(m.inventory, (i) => `${i.maxAbsChange} units`), 'How far your position moved from what you started with.'],
    ['Average change from your starting units', show(m.inventory, (i) => `${i.timeWeightedAbsChange.toFixed(2)} units`), 'The distance from your starting units, averaged over the session time.'],
    [
      'Fill ratio',
      show(m.fillRatio, (f) => `${percent(f.ratio)} (${f.filledQuantity} of ${f.acceptedQuantity} units)`),
      'Units filled divided by units in orders the market accepted. Cancelled and unfilled units count in the total; refused orders do not.',
    ],
    ['Refused orders', `${m.rejectedOrders}`, 'Orders the market did not accept, for example over a limit. They are not in the fill ratio.'],
    ...m.markouts.map((h): [string, ReactNode, string] => [
      `Markout after ${h.horizonMs / 1_000} s`,
      show(h.averageTicks, (avg) => `${ticks(avg)} per fill, ${h.totalMinor.available ? signedMoney(h.totalMinor.value) : ''} in total over ${h.measured} ${h.measured === 1 ? 'fill' : 'fills'}${h.tooLate > 0 ? `; ${h.tooLate} too close to the end` : ''}`),
      `The public price ${h.horizonMs / 1_000} s after each fill against the fill price, positive when it moved your way. A negative value is a warning sign, not proof that the other trader knew more.`,
    ]),
    ['Realized result', signedMoney(m.pnl.realizedMinor), 'Gains and losses on units bought and sold again, first in, first out, starting units included at the starting price. Before fees.'],
    ['Open units at the final price', signedMoney(m.pnl.markToMarketMinor), `The ${Math.abs(m.pnl.openPosition)} ${m.pnl.openPosition < 0 ? 'short' : 'open'} units valued at the final price against what they cost. Before fees.`],
    ['Fees', signedMoney(-m.pnl.feesMinor), 'Every fee charged on your fills.'],
    ['Profit or loss', signedMoney(m.pnl.pnlMinor), 'Realized plus open units minus fees: the same total as the final account.'],
  ];
  return (
    <Panel title="Performance and risk measures">
      <div className="table-scroll table-scroll--full" tabIndex={0} role="region" aria-label="Performance and risk measures table">
        <table className="measures">
          <caption>Each measure, its value and how it is computed</caption>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Value</th>
              <th scope="col">How it is computed</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, value, how]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{value}</td>
                <td>{how}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
