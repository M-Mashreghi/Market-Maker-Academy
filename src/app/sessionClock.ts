/**
 * Session clock (TASK-2.5): the only place where wall-clock time meets a run.
 *
 * It turns button presses and timer ticks into explicit `advanceTo` calls on
 * the adapter. The engine never sees wall-clock time, so how fast, how evenly
 * or in how many pieces the clock runs cannot change a result: only the
 * player's actions and the virtual time they were sent at matter.
 */
import type { Fill } from '../core/types';
import type { GameAdapter } from './adapter';

/** Length of one round in virtual milliseconds. */
export const ROUND_MS = 10_000;
/** How often the automatic clock moves. Purely visual. */
export const TICK_MS = 200;
/** Longest jump per tick in practice, so a sleeping or hidden tab cannot skip the market ahead. */
const MAX_JUMP_MS = 1_000;

/**
 * What the player may do with the clock. `practice` is free play. `timed` is
 * for later timed assessments (docs/ASSESSMENT_PROTOCOL.md): once started the
 * clock keeps real time, with no pause and no single rounds.
 */
export interface ClockPolicy {
  readonly id: 'practice' | 'timed';
  /** Hold at the scenario's review checkpoints (guided practice only). */
  readonly checkpoints: boolean;
  readonly pauseAllowed: boolean;
  readonly stepAllowed: boolean;
  readonly capJumps: boolean;
}
export const PRACTICE_CLOCK: ClockPolicy = Object.freeze({ id: 'practice', checkpoints: true, pauseAllowed: true, stepAllowed: true, capJumps: true });
export const TIMED_CLOCK: ClockPolicy = Object.freeze({ id: 'timed', checkpoints: false, pauseAllowed: false, stepAllowed: false, capJumps: false });

/**
 * `held`: waiting for the player; orders are accepted and time stands still.
 * `auto`: time runs. `paused`: time stands still and orders are refused.
 */
export type ClockPhase = 'held' | 'auto' | 'paused' | 'finished';

/** What happened to the player in the last completed round. */
export interface RoundReport {
  readonly round: number;
  readonly fills: readonly Fill[];
  readonly openOrders: number;
}

/** A moment where guided practice stops for a review (TASK-4.4.3). Times are round boundaries. */
export interface Checkpoint {
  readonly atMs: number;
  readonly title: string;
  readonly text: string;
}

export interface ClockState {
  readonly phase: ClockPhase;
  readonly report: RoundReport | null;
  /** The review checkpoint the clock is holding at, until the player goes on. */
  readonly checkpoint: Checkpoint | null;
}

export interface Timer {
  now(): number;
  /** Call `tick` repeatedly; returns a stop function. */
  every(ms: number, tick: () => void): () => void;
}

export const browserTimer: Timer = {
  now: () => performance.now(),
  every: (ms, tick) => {
    const id = setInterval(tick, ms);
    return () => clearInterval(id);
  },
};

export interface SessionClock {
  readonly policy: ClockPolicy;
  readonly rounds: number;
  getState(): ClockState;
  subscribe(listener: () => void): () => void;
  /** Each command returns false, and does nothing, when the phase or policy does not allow it. */
  start(): boolean;
  pause(): boolean;
  resume(): boolean;
  /** Play to the end of the current round, then hold. */
  playRound(): boolean;
  end(): boolean;
  /** Stop the timer (the screen is going away). */
  dispose(): void;
}

export function createSessionClock(adapter: GameAdapter, durationMs: number, policy: ClockPolicy = PRACTICE_CLOCK, timer: Timer = browserTimer, checkpoints: readonly Checkpoint[] = []): SessionClock {
  let state: ClockState = { phase: adapter.getView().status === 'finished' ? 'finished' : 'held', report: null, checkpoint: null };
  /** Checkpoints still ahead; each holds the clock once. */
  const ahead = new Map((policy.checkpoints ? checkpoints : []).filter((c) => c.atMs > adapter.getView().now).map((c) => [c.atMs, c]));
  let reached: Checkpoint | null = null;
  let stopTimer: (() => void) | null = null;
  /** Events before this index belong to completed rounds. */
  let reported = adapter.getSnapshot().events.length;
  const listeners = new Set<() => void>();

  const set = (next: ClockState) => {
    state = next;
    for (const listener of listeners) listener();
  };
  const halt = () => {
    stopTimer?.();
    stopTimer = null;
  };

  /** Advance, stopping at every round boundary on the way so each round gets its own report, and at the first checkpoint reached. */
  const advance = (target: number) => {
    let report = state.report;
    reached = null;
    while (reached === null && adapter.getView().status === 'running' && adapter.getView().now < target) {
      const boundary = Math.min(durationMs, (Math.floor(adapter.getView().now / ROUND_MS) + 1) * ROUND_MS);
      if (adapter.advanceTo(Math.min(target, boundary)) !== null) break;
      const { view, events } = adapter.getSnapshot();
      if (view.now < boundary) continue;
      const fills = events.slice(reported).flatMap((e) => (e.type === 'fill' ? [e.fill] : []));
      report = { round: Math.ceil(boundary / ROUND_MS), fills, openOrders: view.myOrders.length };
      reported = events.length;
      const checkpoint = ahead.get(boundary);
      if (checkpoint !== undefined && view.status === 'running') {
        ahead.delete(boundary);
        reached = checkpoint;
      }
    }
    return report;
  };
  const over = () => adapter.getView().status !== 'running';

  const run = () => {
    let last = timer.now();
    halt();
    stopTimer = timer.every(TICK_MS, () => {
      const at = timer.now();
      const elapsed = Math.max(0, Math.round(at - last));
      last = at;
      const report = advance(Math.min(durationMs, adapter.getView().now + (policy.capJumps ? Math.min(elapsed, MAX_JUMP_MS) : elapsed)));
      if (over()) {
        halt();
        set({ phase: 'finished', report, checkpoint: null });
      } else if (reached !== null) {
        halt();
        set({ phase: 'held', report, checkpoint: reached });
      } else if (report !== state.report) set({ phase: 'auto', report, checkpoint: null });
    });
    set({ ...state, phase: 'auto', checkpoint: null });
  };

  return {
    policy,
    rounds: Math.ceil(durationMs / ROUND_MS),
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    start() {
      if (state.phase !== 'held') return false;
      run();
      return true;
    },
    pause() {
      if (state.phase !== 'auto' || !policy.pauseAllowed || adapter.pause() !== null) return false;
      halt();
      set({ ...state, phase: 'paused' });
      return true;
    },
    resume() {
      if (state.phase !== 'paused' || adapter.resume() !== null) return false;
      run();
      return true;
    },
    playRound() {
      if (!policy.stepAllowed || (state.phase !== 'held' && state.phase !== 'paused')) return false;
      if (state.phase === 'paused' && adapter.resume() !== null) return false;
      const report = advance(Math.min(durationMs, (Math.floor(adapter.getView().now / ROUND_MS) + 1) * ROUND_MS));
      set({ phase: over() ? 'finished' : 'held', report, checkpoint: over() ? null : reached });
      return true;
    },
    end() {
      if (state.phase === 'finished' || adapter.end() !== null) return false;
      halt();
      set({ ...state, phase: 'finished', checkpoint: null });
      return true;
    },
    dispose() {
      halt();
      if (state.phase === 'auto') state = { ...state, phase: 'held' };
    },
  };
}
