import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { MarketSample } from '../../app/adapter';
import type { Fill, Order } from '../../core/types';
import { PLAYER_ACTOR_ID } from '../../core/types';
import { Panel } from '../../shared/ui';
import { clockText, priceScale, sampleAt, stepPath, thinSeries } from './series';

export interface PriceChartProps {
  readonly samples: readonly MarketSample[];
  readonly durationMs: number;
  /** Public starting price, used for the axis before anyone has quoted. */
  readonly initialTicks: number;
  readonly myOrders: readonly Order[];
  readonly myFills: readonly Fill[];
}

const HEIGHT = 260;
const MARGIN = { top: 12, right: 16, bottom: 28, left: 56 } as const;
const price = (ticks: number | null) => (ticks === null ? 'none' : String(ticks));

/** True when the player was the buyer in this fill. */
export function playerBought(fill: Fill): boolean {
  return (fill.aggressorSide === 'buy') === (fill.takerActorId === PLAYER_ACTOR_ID);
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

/**
 * Price history (TASK-2.4.1, 2.4.3, 2.4.4): best bid and best ask over the
 * whole session as step lines that break where a side was empty, the player's
 * resting prices as dashed lines, and the player's fills as triangles (up for
 * a buy, down for a sell). Pointer or arrow keys read any moment; a summary
 * sentence and a table carry the same facts as text.
 */
export function PriceChart({ samples, durationMs, initialTicks, myOrders, myFills }: PriceChartProps) {
  const [ref, width] = useWidth();
  const [cursor, setCursor] = useState<number | null>(null);
  const bid = useMemo(() => thinSeries(samples, 'bidTicks', durationMs), [samples, durationMs]);
  const ask = useMemo(() => thinSeries(samples, 'askTicks', durationMs), [samples, durationMs]);
  const own = useMemo(() => myOrders.flatMap((o) => (o.kind === 'limit' ? [{ id: o.id, side: o.side, ticks: o.priceTicks as number }] : [])), [myOrders]);
  const scale = useMemo(() => {
    const prices = [...bid, ...ask].flatMap((p) => (p.ticks === null ? [] : [p.ticks]));
    return priceScale([...prices, ...own.map((o) => o.ticks), ...myFills.map((f) => f.priceTicks as number)], initialTicks);
  }, [bid, ask, own, myFills, initialTicks]);

  const latest = samples[samples.length - 1];
  const now = latest?.at ?? 0;
  const plotWidth = Math.max(1, width - MARGIN.left - MARGIN.right);
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = (at: number) => MARGIN.left + (at / durationMs) * plotWidth;
  const y = (ticks: number) => MARGIN.top + ((scale.max - ticks) / (scale.max - scale.min)) * plotHeight;

  const read = cursor === null ? undefined : sampleAt(samples, cursor);
  // Recomputed only when the data changes, not on every pointer move (TASK-8.5.5).
  const summary = useMemo(() => summarizeHistory(samples, myFills), [samples, myFills]);
  // Pointer moves arrive far faster than frames; keep the latest and draw it once per frame (TASK-8.5.2).
  const pending = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);
  const onPointer = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const at = ((event.clientX - box.left - MARGIN.left) / plotWidth) * durationMs;
    pending.current = Math.min(now, Math.max(0, at));
    if (frame.current !== null) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      setCursor(pending.current);
    });
  };
  const leave = () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    setCursor(null);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = { ArrowLeft: -1_000, ArrowRight: 1_000, PageDown: -10_000, PageUp: 10_000 }[event.key];
    if (move !== undefined) setCursor(Math.min(now, Math.max(0, (cursor ?? now) + move)));
    else if (event.key === 'Home') setCursor(0);
    else if (event.key === 'End') setCursor(now);
    else if (event.key === 'Escape') setCursor(null);
    else return;
    event.preventDefault();
  };
  const readout = (s: MarketSample, at: number) => `${clockText(at)}: best bid ${price(s.bidTicks)}, best ask ${price(s.askTicks)}`;

  return (
    <Panel title="Price history">
      <p>{summary}</p>
      <ul className="chart-legend">
        <li><span className="key key--ask" aria-hidden="true" /> Best ask</li>
        <li><span className="key key--bid" aria-hidden="true" /> Best bid</li>
        <li><span className="key key--own" aria-hidden="true" /> Your open orders</li>
        <li><span aria-hidden="true">▲</span> You bought</li>
        <li><span aria-hidden="true">▼</span> You sold</li>
      </ul>
      <div
        ref={ref}
        className="chart"
        tabIndex={0}
        role="slider"
        aria-label="Read the price history by time"
        aria-valuemin={0}
        aria-valuemax={Math.floor(now / 1_000)}
        aria-valuenow={Math.floor((cursor ?? now) / 1_000)}
        aria-valuetext={read !== undefined && cursor !== null ? readout(read, cursor) : latest === undefined ? 'No data yet' : readout(latest, now)}
        onKeyDown={onKey}
        onBlur={() => setCursor(null)}
      >
        <svg width="100%" height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} aria-hidden="true" onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={leave}>
          {scale.ticks.map((t) => (
            <g key={t}>
              <line className="chart__grid" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(t)} y2={y(t)} />
              <text className="chart__text" x={MARGIN.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{t}</text>
            </g>
          ))}
          {[0, 0.5, 1].map((f) => (
            <text key={f} className="chart__text" x={x(f * durationMs)} y={HEIGHT - 8} textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}>{clockText(f * durationMs)}</text>
          ))}
          {own.map((o) => (
            <line key={o.id} className="chart__own" x1={MARGIN.left} x2={width - MARGIN.right} y1={y(o.ticks)} y2={y(o.ticks)} />
          ))}
          <path className="chart__line chart__line--ask" d={stepPath(ask, x, y, now)} />
          <path className="chart__line chart__line--bid" d={stepPath(bid, x, y, now)} />
          {myFills.map((f) => (
            <path key={f.id} className="chart__fill" d={playerBought(f) ? 'M0 -7L7 5H-7Z' : 'M0 7L7 -5H-7Z'} transform={`translate(${x(f.at)} ${y(f.priceTicks)})`} />
          ))}
          {read !== undefined && cursor !== null && (
            <>
              <line className="chart__cursor" x1={x(cursor)} x2={x(cursor)} y1={MARGIN.top} y2={HEIGHT - MARGIN.bottom} />
              {read.askTicks !== null && <circle className="chart__dot chart__dot--ask" cx={x(cursor)} cy={y(read.askTicks)} r={5} />}
              {read.bidTicks !== null && <circle className="chart__dot chart__dot--bid" cx={x(cursor)} cy={y(read.bidTicks)} r={5} />}
            </>
          )}
        </svg>
        <p className="chart__readout" aria-hidden="true">{read !== undefined && cursor !== null ? readout(read, cursor) : 'Point at the chart, or focus it and use the arrow keys, to read a moment.'}</p>
      </div>
      <details>
        <summary>Show price history as a table</summary>
        <MemoHistoryTable samples={samples} now={now} />
      </details>
    </Panel>
  );
}

/** One plain sentence (or two) with the same headline facts as the chart. */
export function summarizeHistory(samples: readonly MarketSample[], myFills: readonly Fill[]): string {
  const mids = samples.flatMap((s) => (s.bidTicks !== null && s.askTicks !== null ? [(s.bidTicks + s.askTicks) / 2] : []));
  const first = mids[0];
  const last = mids[mids.length - 1];
  const fills = myFills.length === 0 ? 'You have no fills yet.' : `You have ${myFills.length} ${myFills.length === 1 ? 'fill' : 'fills'}.`;
  if (first === undefined || last === undefined) return `No two-sided market yet, so there is no midpoint to plot. ${fills}`;
  const change = last - first;
  const move = change === 0 ? 'the same as at first' : `${Math.abs(change)} ticks ${change > 0 ? 'higher' : 'lower'} than at first`;
  return `The latest two-sided midpoint is ${last} ticks, ${move}. It ranged from ${mids.reduce((a, b) => Math.min(a, b))} to ${mids.reduce((a, b) => Math.max(a, b))}. ${fills}`;
}

const TABLE_STEP_MS = 5_000;

/** The table re-renders only when the samples change, not when the chart cursor moves. */
const MemoHistoryTable = memo(function MemoHistoryTable(props: { readonly samples: readonly MarketSample[]; readonly now: number }) {
  return <HistoryTable {...props} />;
});

function HistoryTable({ samples, now }: { readonly samples: readonly MarketSample[]; readonly now: number }) {
  const times: number[] = [];
  for (let t = 0; t < now; t += TABLE_STEP_MS) times.push(t);
  times.push(now);
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Price history table">
      <table>
        <caption>Best prices every 5 seconds of market time, newest first</caption>
        <thead>
          <tr><th scope="col">Time</th><th scope="col">Best bid (ticks)</th><th scope="col">Best ask (ticks)</th></tr>
        </thead>
        <tbody>
          {times.reverse().map((t) => {
            const s = sampleAt(samples, t);
            return (
              <tr key={t}><th scope="row">{clockText(t)}</th><td>{price(s?.bidTicks ?? null)}</td><td>{price(s?.askTicks ?? null)}</td></tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
