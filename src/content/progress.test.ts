import { describe, expect, it, vi } from 'vitest';
import { memoryBackend, openBestBackend, type StorageBackend } from '../storage/backend';
import { createMemoryProgress, createProgressStore, parseProgress, PROGRESS_KEY, statusOf } from './progress';

/** A backend shared by several stores, as two page loads share IndexedDB. */
function persistentBackend(): StorageBackend & { raw: () => unknown } {
  const mem = memoryBackend();
  let last: unknown;
  return {
    kind: 'indexeddb',
    get: (k) => mem.get(k),
    set: async (k, v) => {
      last = v;
      await mem.set(k, v);
    },
    delete: (k) => mem.delete(k),
    raw: () => last,
  };
}

describe('lesson progress', () => {
  it('records each seen section once and reports a status', async () => {
    const store = createMemoryProgress();
    await store.ready;
    const listener = vi.fn();
    store.subscribe(listener);
    expect(statusOf(store.get('L01'))).toBe('not_started');
    store.markSeen('L01', 0, 3);
    store.markSeen('L01', 0, 3);
    store.markSeen('L01', 2, 3);
    expect(store.get('L01')).toEqual({ seen: [0, 2], sectionCount: 3, completed: false });
    expect(statusOf(store.get('L01'))).toBe('in_progress');
    store.markSeen('L01', 1, 3);
    expect(statusOf(store.get('L01'))).toBe('read');
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('ignores impossible sections; a lesson that changes size keeps its completed mark', async () => {
    const store = createMemoryProgress();
    await store.ready;
    for (const [i, n] of [[-1, 3], [3, 3], [1.5, 3], [0, Number.NaN], [0, 201]]) store.markSeen('L01', i as number, n as number);
    expect(store.get('L01')).toBeNull();
    store.markSeen('L01', 0, 2);
    store.markSeen('L01', 1, 2);
    store.markSeen('L01', 4, 5);
    expect(store.get('L01')).toEqual({ seen: [4], sectionCount: 5, completed: true });
    expect(statusOf(store.get('L01'))).toBe('read');
    store.markSeen('L02', 0, 2);
    store.markSeen('L02', 0, 3);
    expect(statusOf(store.get('L02'))).toBe('in_progress');
  });

  it('counts check-question attempts', async () => {
    const store = createMemoryProgress();
    store.recordAttempt('Q001', false);
    store.recordAttempt('Q001', true);
    store.recordAttempt('not an id', true);
    expect(store.attemptsOf('Q001')).toEqual({ attempts: 2, correct: 1, lastCorrect: true });
    expect(store.attemptsOf('Q002')).toBeNull();
    expect(Object.keys(store.snapshot().attempts)).toEqual(['Q001']);
  });
});

describe('saved progress', () => {
  it('survives a reload: a second store on the same storage sees what the first saved', async () => {
    const db = persistentBackend();
    const first = createProgressStore({ backend: db });
    await first.ready;
    expect(first.storage()).toBe('saved');
    first.markSeen('L01', 0, 2);
    first.markSeen('L01', 1, 2);
    first.recordAttempt('Q001', true);
    await vi.waitFor(() => expect(db.raw()).toMatchObject({ lessons: { L01: { completed: true } } }));
    const reloaded = createProgressStore({ backend: db });
    await reloaded.ready;
    expect(statusOf(reloaded.get('L01'))).toBe('read');
    expect(reloaded.attemptsOf('Q001')).toEqual({ attempts: 1, correct: 1, lastCorrect: true });
  });

  it('keeps what was read while the saved record was still loading', async () => {
    const db = persistentBackend();
    await db.set(PROGRESS_KEY, { schemaVersion: 1, lessons: { L01: { seen: [0], sectionCount: 3, completed: false } }, attempts: { Q001: { attempts: 1, correct: 0, lastCorrect: false } } });
    const store = createProgressStore({ backend: db });
    store.markSeen('L01', 2, 3);
    store.recordAttempt('Q001', true);
    await store.ready;
    expect(store.get('L01')?.seen).toEqual([0, 2]);
    expect(store.attemptsOf('Q001')).toEqual({ attempts: 2, correct: 1, lastCorrect: true });
    await vi.waitFor(() => expect(db.raw()).toMatchObject({ lessons: { L01: { seen: [0, 2] } } }));
  });

  it('leaves a damaged or newer record untouched, keeps new progress in memory, and reset deletes it', async () => {
    for (const saved of [{ schemaVersion: 2, lessons: {}, attempts: {}, extra: true }, 'not json', { schemaVersion: 1, lessons: { L01: { seen: [5], sectionCount: 3, completed: false } }, attempts: {} }]) {
      const db = persistentBackend();
      await db.set(PROGRESS_KEY, saved);
      const store = createProgressStore({ backend: db });
      await store.ready;
      expect(store.storage()).toBe('unreadable');
      store.markSeen('L01', 0, 3);
      expect(await db.get(PROGRESS_KEY)).toEqual(saved);
      await store.reset();
      expect(await db.get(PROGRESS_KEY)).toBeUndefined();
      expect(store.storage()).toBe('saved');
      expect(store.get('L01')).toBeNull();
    }
  });

  it('falls back to memory when storage is missing, refuses to open, or fails to write', async () => {
    expect((await openBestBackend(undefined)).kind).toBe('memory');
    const broken = { open: () => { throw new Error('blocked'); } } as unknown as IDBFactory;
    expect((await openBestBackend(broken)).kind).toBe('memory');
    const store = createProgressStore({ backend: Promise.reject(new Error('denied')) });
    await store.ready;
    expect(store.storage()).toBe('memory');
    const failing: StorageBackend = { kind: 'indexeddb', get: async () => undefined, set: async () => { throw new Error('quota'); }, delete: async () => undefined };
    const s2 = createProgressStore({ backend: failing });
    await s2.ready;
    s2.markSeen('L01', 0, 2);
    await vi.waitFor(() => expect(s2.storage()).toBe('memory'));
    expect(s2.get('L01')?.seen).toEqual([0]);
  });

  it('validates the record format strictly and with bounds', () => {
    const good = { schemaVersion: 1, lessons: { L01: { seen: [1, 0, 1], sectionCount: 3, completed: false } }, attempts: { Q001: { attempts: 2, correct: 1, lastCorrect: false } } };
    expect(parseProgress(good)?.lessons.L01?.seen).toEqual([0, 1]);
    const bad: unknown[] = [
      null,
      [],
      { ...good, schemaVersion: '1' },
      { ...good, lessons: { '../x': good.lessons.L01 } },
      { ...good, lessons: { L01: { ...good.lessons.L01, seen: [0, 1, 2, 3] } } },
      { ...good, lessons: { L01: { ...good.lessons.L01, sectionCount: 1e9 } } },
      { ...good, attempts: { Q001: { attempts: 1, correct: 2, lastCorrect: true } } },
      { ...good, attempts: { Q001: { attempts: 0, correct: 0, lastCorrect: false } } },
      { ...good, attempts: { Q001: { attempts: 2, correct: 0, lastCorrect: true } } },
      { ...good, lessons: Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`L${String(i).padStart(3, '0')}`, good.lessons.L01])) },
    ];
    for (const b of bad) expect(parseProgress(b), JSON.stringify(b).slice(0, 80)).toBeNull();
  });
});
