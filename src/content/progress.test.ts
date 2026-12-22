import { describe, expect, it, vi } from 'vitest';
import { createMemoryProgress, statusOf } from './progress';

describe('lesson progress', () => {
  it('records each seen section once and reports a status', () => {
    const store = createMemoryProgress();
    const listener = vi.fn();
    store.subscribe(listener);
    expect(statusOf(store.get('L01'))).toBe('not_started');
    store.markSeen('L01', 0, 3);
    store.markSeen('L01', 0, 3);
    store.markSeen('L01', 2, 3);
    expect(store.get('L01')).toEqual({ seen: [0, 2], sectionCount: 3 });
    expect(statusOf(store.get('L01'))).toBe('in_progress');
    store.markSeen('L01', 1, 3);
    expect(statusOf(store.get('L01'))).toBe('read');
    expect(listener).toHaveBeenCalledTimes(3);
    expect(store.version()).toBe(3);
  });

  it('ignores impossible sections and restarts when a lesson gains sections', () => {
    const store = createMemoryProgress();
    for (const [i, n] of [[-1, 3], [3, 3], [1.5, 3], [0, Number.NaN]]) store.markSeen('L01', i as number, n as number);
    expect(store.get('L01')).toBeNull();
    store.markSeen('L01', 0, 2);
    store.markSeen('L01', 1, 2);
    store.markSeen('L01', 4, 5);
    expect(store.get('L01')).toEqual({ seen: [4], sectionCount: 5 });
  });
});
