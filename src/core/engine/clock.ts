/**
 * Monotonic virtual clock and event sequence allocator (TASK-1.2.2).
 * Time is integer milliseconds since run start; it only moves when the engine
 * says so, never with the wall clock or UI frames.
 */
import type { EventSeq, VirtualTimeMs } from '../types';
import { ok, reject, type Result } from '../domain/result';
import { virtualTimeMs } from '../domain/units';

export interface VirtualClock {
  readonly now: VirtualTimeMs;
  /** Next sequence number to issue: gap-free, starting at 0. */
  readonly nextSeq: number;
}

export const START_CLOCK: VirtualClock = Object.freeze({ now: 0 as VirtualTimeMs, nextSeq: 0 });

/** Move time forward (or keep it). Moving backwards is CLOCK_REGRESSION. */
export function advanceTo(clock: VirtualClock, at: number): Result<VirtualClock> {
  const time = virtualTimeMs(at);
  if (!time.ok) return time;
  if (time.value < clock.now) return reject('CLOCK_REGRESSION');
  return ok(Object.freeze({ now: time.value, nextSeq: clock.nextSeq }));
}

/** Issue the next sequence number. */
export function issueSeq(clock: VirtualClock): { readonly seq: EventSeq; readonly clock: VirtualClock } {
  if (!Number.isSafeInteger(clock.nextSeq + 1)) throw new RangeError('issueSeq: sequence space exhausted.');
  return { seq: clock.nextSeq as EventSeq, clock: Object.freeze({ now: clock.now, nextSeq: clock.nextSeq + 1 }) };
}
