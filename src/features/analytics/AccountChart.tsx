import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Panel } from '../../shared/ui';
import { money, signedMoney, type FillRow } from '../account/account';
import { clockText, priceScale, stepPath, type SeriesPoint } from '../market/series';
import type { EquityPoint } from './metrics';

const HEIGHT = 150;
const MARGIN = { top: 10, right: 16, bottom: 24, left: 72 } as const;
const MAX_POINTS = 400;

/** At most MAX_POINTS points for drawing, keeping the last value of each time bucket; values read out come from the full data. */
export function thinPath(points: readonly EquityPoint[], key: 'equityMinor' | 'position', durationMs: number): SeriesPoint[] {
  if (points.length <= MAX_POINTS) return points.map((p) => ({ at: p.at, ticks: p[key] }));
  const bucket = durationMs / MAX_POINTS;
  const out: SeriesPoint[] = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (last !== undefined && Math.floor(last.at / bucket) === Math.floor(p.at / bucket)) out[out.length - 1] = { at: last.at, ticks: p[key] };
    else out.push({ at: p.at, ticks: p[key] });
  }
  return out;
}

function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const next = Math.round(entries[0]?.contentRect.width ?? 0);
      if (next > 0) setWidth(next);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

export interface AccountChartProps {
  readonly curve: readonly EquityPoint[];
  readonly fills: readonly FillRow[];
  readonly durationMs: number;
  readonly startEquityMinor: number;
  readonly startInventory: number;
}

/** Equity after a fill, from the full curve: the last point at or after the fill time. */
function equityAfter(curve: readonly EquityPoint[], at: number): EquityPoint | undefined {
  return curve.find((p) => p.at >= at) ?? curve[curve.length - 1];
}

/**
 * Equity and inventory over the session (TASK-6.5.3), one value axis per chart,
 * with every fill marked. The charts are linked to events: arrow keys step
 * from fill to fill and read its event number, price, equity and position;
 * a table carries the same facts.
 */
export function AccountChart({ curve, fills, durationMs, startEquityMinor, startInventory }: AccountChartProps) {
  const [ref, width] = useWidth();
  const [selected, setSelected] = useState<number | null>(null);
  const equity = useMemo(() => thinPath(curve, 'equityMinor', durationMs), [curve, durationMs]);
  const position = useMemo(() => thinPath(curve, 'position', durationMs), [curve, durationMs]);
  const plotWidth = Math.max(1, width - MARGIN.left - MARGIN.right);
  const x = (at: number) => MARGIN.left + (Math.min(at, durationMs) / Math.max(1, durationMs)) * plotWidth;
  const fill = selected === null ? undefined : fills[selected];
  const after = fill === undefined ? undefined : equityAfter(curve, fill.at);
  const readout =
    fill === undefined || after === undefined
      ? `${fills.length} ${fills.length === 1 ? 'fill' : 'fills'}. Focus the charts and use the arrow keys to step through them.`
      : `Fill ${(selected ?? 0) + 1} of ${fills.length}, event ${fill.eventSeq}, at ${clockText(fill.at)}: ${fill.side === 'buy' ? 'bought' : 'sold'} ${fill.quantity} at ${fill.priceTicks} ticks. Equity ${money(after.equityMinor)} (${signedMoney(after.equityMinor - startEquityMinor)} since the start), position ${fill.positionAfter}.`;
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (fills.length === 0) return;
    const last = fills.length - 1;
    const current = selected ?? -1;
    const next = { ArrowRight: Math.min(last, current + 1), ArrowLeft: Math.max(0, current - 1), Home: 0, End: last }[event.key];
    if (next !== undefined) setSelected(next);
    else if (event.key === 'Escape') setSelected(null);
    else return;
    event.preventDefault();
  };

  const chart = (title: string, series: SeriesPoint[], base: number, format: (v: number) => string, markY: (f: FillRow) => number) => {
    const values = series.flatMap((p) => (p.ticks === null ? [] : [p.ticks]));
    const scale = priceScale([...values, base], base);
    const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
    const y = (v: number) => MARGIN.top + ((scale.max - v) / Math.max(1, scale.max - scale.min)) * plotHeight;
    return (
      <figure className="account-chart">
        <figcaption>{title}</figcaption>
        <svg width="100%" height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true">
          {scale.ticks.map((t) => (
            <g key={t}>
              <line className="chart__grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(t)} y2={y(t)} />
              <text className="chart__text" x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{format(t)}</text>
            </g>
          ))}
          <line className="chart__own" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(base)} y2={y(base)} />
          {[0, 0.5, 1].map((f) => (
            <text key={f} className="chart__text" x={x(f * durationMs)} y={HEIGHT - 6} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}>{clockText(f * durationMs)}</text>
          ))}
          <path className="chart__line chart__line--bid" d={stepPath(series, x, y, durationMs)} />
          {fills.map((f, i) => (
            <path key={f.id} className={i === selected ? 'chart__fill chart__fill--selected' : 'chart__fill'} d={f.side === 'buy' ? 'M0 -6L6 4H-6Z' : 'M0 6L6 -4H-6Z'} transform={`translate(${x(f.at)} ${y(markY(f))})`} />
          ))}
          {fill !== undefined && <line className="chart__cursor" x1={x(fill.at)} x2={x(fill.at)} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom} />}
        </svg>
      </figure>
    );
  };

  return (
    <Panel title="Equity and position over time">
      <ul className="chart-legend">
        <li><span aria-hidden="true">▲</span> You bought</li>
        <li><span aria-hidden="true">▼</span> You sold</li>
        <li><span className="key key--start" aria-hidden="true" /> Where you started</li>
      </ul>
      <div
        ref={ref}
        className="chart"
        tabIndex={0}
        role="slider"
        aria-label="Step through your fills on the equity and position charts"
        aria-valuemin={0}
        aria-valuemax={fills.length}
        aria-valuenow={selected === null ? 0 : selected + 1}
        aria-valuetext={readout}
        onKeyDown={onKey}
      >
        {chart('Equity: cash plus units at the public price', equity, startEquityMinor, (v) => money(v), (f) => equityAfter(curve, f.at)?.equityMinor ?? startEquityMinor)}
        {chart('Position in units', position, startInventory, (v) => String(v), (f) => f.positionAfter)}
        <p className="chart__readout" aria-hidden="true">{readout}</p>
      </div>
      <details>
        <summary>Show equity and position after each fill as a table</summary>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Equity and position after each fill">
          <table>
            <caption>Your account after each fill</caption>
            <thead>
              <tr><th scope="col">Fill</th><th scope="col">Time</th><th scope="col">Event</th><th scope="col">Trade</th><th scope="col">Position after</th><th scope="col">Equity after</th></tr>
            </thead>
            <tbody>
              {fills.map((f, i) => (
                <tr key={f.id}>
                  <th scope="row">{i + 1}</th>
                  <td>{clockText(f.at)}</td>
                  <td>{f.eventSeq}</td>
                  <td>{f.side === 'buy' ? 'Bought' : 'Sold'} {f.quantity} at {f.priceTicks}</td>
                  <td>{f.positionAfter}</td>
                  <td>{money(equityAfter(curve, f.at)?.equityMinor ?? startEquityMinor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Panel>
  );
}
