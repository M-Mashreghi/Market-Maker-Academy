import { afterEach, describe, expect, it, vi } from 'vitest';
import { unwrap } from '../domain/result';
import { START_CLOCK, advanceTo, issueSeq, type VirtualClock } from './clock';
import { compareKeys, drainUntil, emptyQueue, schedule, type EventQueue, type Scheduled } from './eventQueue';
import { createPrng, nextIntBelow, type PrngState } from './prng';

const code = (r: { ok: boolean; rejection?: { code: string } }) => (r.ok ? 'ok' : r.rejection?.code);

afterEach(() => vi.restoreAllMocks());

describe('virtual clock', () => {
  it('moves forward, issues gap-free sequence numbers and refuses to go backwards', () => {
    let clock = unwrap(advanceTo(START_CLOCK, 100));
    const seqs: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      const issued = issueSeq(clock);
      seqs.push(issued.seq);
      clock = issued.clock;
    }
    expect(seqs).toEqual([0, 1, 2]);
    expect(unwrap(advanceTo(clock, 100)).now).toBe(100);
    expect(code(advanceTo(clock, 99))).toBe('CLOCK_REGRESSION');
    expect(code(advanceTo(clock, 1.5))).toBe('NUMERIC_OVERFLOW');
    expect(START_CLOCK).toEqual({ now: 0, nextSeq: 0 });
  });
});

describe('event queue ordering', () => {
  it('orders by time, then priority class, then scheduling sequence', () => {
    let queue: EventQueue<string> = emptyQueue();
    let clock: VirtualClock = START_CLOCK;
    const add = (at: number, priority: number, name: string) => {
      const r = unwrap(schedule(queue, clock, at, priority, name));
      queue = r.queue;
      clock = r.clock;
    };
    add(50, 1, 'late-low');
    add(10, 2, 'early-p2-first');
    add(10, 0, 'early-p0');
    add(10, 2, 'early-p2-second');
    add(50, 0, 'late-high');
    const drained = unwrap(drainUntil(queue, clock, 1_000));
    expect(drained.events.map((e) => e.payload)).toEqual(['early-p0', 'early-p2-first', 'early-p2-second', 'late-high', 'late-low']);
    expect(drained.queue).toEqual([]);
    expect(drained.clock.now).toBe(1_000);
  });

  it('keeps later events queued and rejects scheduling in the past', () => {
    let queue: EventQueue<string> = emptyQueue();
    let clock: VirtualClock = START_CLOCK;
    for (const at of [5, 15]) {
      const r = unwrap(schedule(queue, clock, at, 0, `t${at}`));
      queue = r.queue;
      clock = r.clock;
    }
    const first = unwrap(drainUntil(queue, clock, 10));
    expect(first.events.map((e) => e.payload)).toEqual(['t5']);
    expect(first.queue.map((e) => e.payload)).toEqual(['t15']);
    expect(code(schedule(first.queue, first.clock, 9, 0, 'past'))).toBe('CLOCK_REGRESSION');
    expect(code(drainUntil(first.queue, first.clock, 9))).toBe('CLOCK_REGRESSION');
    expect(() => schedule(first.queue, first.clock, 20, 16, 'x')).toThrow(RangeError);
  });

  it('compareKeys is a strict total order on distinct keys', () => {
    expect(compareKeys({ at: 1, priorityClass: 0, seq: 1 } as never, { at: 1, priorityClass: 0, seq: 2 } as never)).toBeLessThan(0);
    expect(compareKeys({ at: 2, priorityClass: 0, seq: 0 } as never, { at: 1, priorityClass: 9, seq: 9 } as never)).toBeGreaterThan(0);
  });
});

/** A tiny deterministic "simulation": arrivals drawn from the PRNG, processed by draining in UI-sized frames. */
function simulate(seed: string, frameMs: number, horizonMs = 5_000): string[] {
  let rng: PrngState = unwrap(createPrng(seed));
  let queue: EventQueue<string> = emptyQueue();
  let clock: VirtualClock = START_CLOCK;
  for (let i = 0; i < 200; i += 1) {
    const at = nextIntBelow(rng, horizonMs);
    rng = at.state;
    const priority = nextIntBelow(rng, 3);
    rng = priority.state;
    const r = unwrap(schedule(queue, clock, at.value, priority.value, `e${i}`));
    queue = r.queue;
    clock = r.clock;
  }
  const processed: Scheduled<string>[] = [];
  for (let t = frameMs; ; t += frameMs) {
    const step = unwrap(drainUntil(queue, clock, Math.min(t, horizonMs)));
    processed.push(...step.events);
    queue = step.queue;
    clock = step.clock;
    if (clock.now >= horizonMs) break;
  }
  return processed.map((e) => `${e.key.at}:${e.key.priorityClass}:${e.key.seq}:${e.payload}`);
}

describe('determinism (TASK-1.2 acceptance)', () => {
  it('same seed and actions yield identical event vectors', () => {
    expect(simulate('replay-seed', 16)).toEqual(simulate('replay-seed', 16));
    expect(simulate('replay-seed', 16)).toHaveLength(200);
  });

  it('a different seed yields a different event vector', () => {
    expect(simulate('replay-seed', 16)).not.toEqual(simulate('other-seed', 16));
  });

  it('event order does not depend on the UI frame rate', () => {
    const at60fps = simulate('frame-rate', 16);
    expect(simulate('frame-rate', 33)).toEqual(at60fps);
    expect(simulate('frame-rate', 1)).toEqual(at60fps);
    expect(simulate('frame-rate', 5_000)).toEqual(at60fps);
  });

  it('never consults Math.random or the wall clock', () => {
    const random = vi.spyOn(Math, 'random');
    const now = vi.spyOn(Date, 'now');
    simulate('no-ambient-entropy', 16);
    expect(random).not.toHaveBeenCalled();
    expect(now).not.toHaveBeenCalled();
  });
});
