/**
 * Chart data helpers (TASK-2.4). Pure: no React, no DOM.
 * All inputs are public samples recorded by the game adapter.
 */
import type { MarketSample } from '../../app/adapter';

export interface SeriesPoint {
  readonly at: number;
  /** Null where that side of the book was empty; the line breaks there. */
  readonly ticks: number | null;
}

export type PriceKey = 'bidTicks' | 'askTicks';

/**
 * Reduce a long history to at most about four points per time bucket while
 * keeping what the eye needs: each bucket's first, lowest, highest and last
 * price, and every bucket that contains a gap. Short histories are unchanged.
 */
export function thinSeries(samples: readonly MarketSample[], key: PriceKey, durationMs: number, buckets = 240): readonly SeriesPoint[] {
  const points = samples.map((s) => ({ at: s.at, ticks: s[key] }));
  if (points.length <= buckets * 4) return points;
  const out: SeriesPoint[] = [];
  let start = 0;
  const bucketOf = (p: SeriesPoint) => Math.floor((p.at * buckets) / Math.max(1, durationMs));
  while (start < points.length) {
    const first = points[start] as SeriesPoint;
    let end = start;
    let low = -1;
    let high = -1;
    let gap = -1;
    while (end < points.length && bucketOf(points[end] as SeriesPoint) === bucketOf(first)) {
      const t = (points[end] as SeriesPoint).ticks;
      if (t === null) gap = end;
      else {
        if (low < 0 || t < ((points[low] as SeriesPoint).ticks as number)) low = end;
        if (high < 0 || t > ((points[high] as SeriesPoint).ticks as number)) high = end;
      }
      end += 1;
    }
    const keep = [...new Set([start, low, high, gap, end - 1])].filter((i) => i >= 0).sort((a, b) => a - b);
    for (const i of keep) out.push(points[i] as SeriesPoint);
    start = end;
  }
  return out;
}

export interface PriceScale {
  readonly min: number;
  readonly max: number;
  readonly ticks: readonly number[];
}

/** Axis range around the given prices with clean steps (1, 2, 5, 10, ...), never narrower than ten ticks. */
export function priceScale(prices: readonly number[], fallback: number): PriceScale {
  let low = prices.length === 0 ? fallback : Math.min(...prices);
  let high = prices.length === 0 ? fallback : Math.max(...prices);
  if (high - low < 10) {
    const middle = Math.round((low + high) / 2);
    low = middle - 5;
    high = middle + 5;
  }
  let step = 1;
  for (let scale = 1; (high - low) / step > 5; scale *= 10) {
    for (const base of [1, 2, 5]) {
      step = base * scale;
      if ((high - low) / step <= 5) break;
    }
  }
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step;
  const ticks: number[] = [];
  for (let t = min; t <= max; t += step) ticks.push(t);
  return { min, max, ticks };
}

/** Step-line SVG path; the pen lifts over gaps and the last price extends to `endAt`. */
export function stepPath(points: readonly SeriesPoint[], x: (at: number) => number, y: (ticks: number) => number, endAt: number): string {
  let d = '';
  let drawing = false;
  for (const p of points) {
    if (p.ticks === null) {
      if (drawing) d += `H${x(p.at).toFixed(1)}`;
      drawing = false;
    } else if (drawing) d += `H${x(p.at).toFixed(1)}V${y(p.ticks).toFixed(1)}`;
    else {
      d += `M${x(p.at).toFixed(1)} ${y(p.ticks).toFixed(1)}`;
      drawing = true;
    }
  }
  return drawing ? `${d}H${x(endAt).toFixed(1)}` : d;
}

/** The latest sample at or before `at` (binary search over the ordered history). */
export function sampleAt(samples: readonly MarketSample[], at: number): MarketSample | undefined {
  let low = 0;
  let high = samples.length - 1;
  let found: MarketSample | undefined;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const s = samples[mid] as MarketSample;
    if (s.at <= at) {
      found = s;
      low = mid + 1;
    } else high = mid - 1;
  }
  return found;
}

/** Virtual time as m:ss, e.g. 65000 -> "1:05". */
export function clockText(ms: number): string {
  const seconds = Math.floor(ms / 1_000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
