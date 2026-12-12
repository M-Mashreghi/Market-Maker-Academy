/**
 * Deterministic event queue (TASK-1.2.3). Events are ordered by the canonical
 * key (virtual time, priority class, sequence) from ADR-0007 / events.ts. The
 * sequence is issued by the virtual clock at scheduling time, so ties at the
 * same time and priority resolve in scheduling order, independent of how often
 * (or in what step sizes) the queue is drained.
 */
import type { EventOrderKey, VirtualTimeMs } from '../types';
import { ok, reject, type Result } from '../domain/result';
import { virtualTimeMs } from '../domain/units';
import { issueSeq, type VirtualClock } from './clock';

export const MAX_PRIORITY_CLASS = 15;

export interface Scheduled<T> {
  readonly key: EventOrderKey;
  readonly payload: T;
}

export type EventQueue<T> = readonly Scheduled<T>[];

export function emptyQueue<T>(): EventQueue<T> {
  return Object.freeze([]) as EventQueue<T>;
}

/** Total order on keys: negative if a sorts first. Sequences are unique, so this never returns 0 for distinct events. */
export function compareKeys(a: EventOrderKey, b: EventOrderKey): number {
  return a.at - b.at || a.priorityClass - b.priorityClass || a.seq - b.seq;
}

/**
 * Schedule an event. Scheduling in the past (before clock.now) is
 * CLOCK_REGRESSION; priority must be an integer 0..MAX_PRIORITY_CLASS.
 */
export function schedule<T>(
  queue: EventQueue<T>,
  clock: VirtualClock,
  at: number,
  priorityClass: number,
  payload: T,
): Result<{ readonly queue: EventQueue<T>; readonly clock: VirtualClock; readonly key: EventOrderKey }> {
  const time = virtualTimeMs(at);
  if (!time.ok) return time;
  if (time.value < clock.now) return reject('CLOCK_REGRESSION');
  if (!Number.isInteger(priorityClass) || priorityClass < 0 || priorityClass > MAX_PRIORITY_CLASS) {
    throw new RangeError(`schedule: priorityClass must be an integer 0..${MAX_PRIORITY_CLASS}.`);
  }
  const issued = issueSeq(clock);
  const key: EventOrderKey = Object.freeze({ at: time.value, priorityClass, seq: issued.seq });
  // Binary search for the insertion point (stable: new key sorts after equal-time/priority entries).
  let lo = 0;
  let hi = queue.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const item = queue[mid];
    if (item !== undefined && compareKeys(item.key, key) < 0) lo = mid + 1;
    else hi = mid;
  }
  const next = [...queue.slice(0, lo), Object.freeze({ key, payload }), ...queue.slice(lo)];
  return ok({ queue: Object.freeze(next), clock: issued.clock, key });
}

/**
 * Remove and return, in canonical order, every event with time <= `until`,
 * and advance the clock to `until`. Events scheduled at a later time stay queued.
 */
export function drainUntil<T>(
  queue: EventQueue<T>,
  clock: VirtualClock,
  until: number,
): Result<{ readonly events: readonly Scheduled<T>[]; readonly queue: EventQueue<T>; readonly clock: VirtualClock }> {
  const time = virtualTimeMs(until);
  if (!time.ok) return time;
  if (time.value < clock.now) return reject('CLOCK_REGRESSION');
  let count = 0;
  while (count < queue.length && (queue[count]?.key.at ?? Infinity) <= time.value) count += 1;
  return ok({
    events: queue.slice(0, count),
    queue: Object.freeze(queue.slice(count)),
    clock: Object.freeze({ now: time.value as VirtualTimeMs, nextSeq: clock.nextSeq }),
  });
}
