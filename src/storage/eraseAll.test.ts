import { describe, expect, it } from 'vitest';
import { DB_NAME } from './backend';
import { eraseAllLocalData } from './eraseAll';

function fakeFactory(outcome: 'success' | 'error' | 'throw') {
  const deleted: string[] = [];
  return {
    deleted,
    deleteDatabase(name: string) {
      if (outcome === 'throw') throw new Error('SecurityError');
      deleted.push(name);
      const r: { onsuccess: (() => void) | null; onerror: (() => void) | null } = { onsuccess: null, onerror: null };
      queueMicrotask(() => (outcome === 'success' ? r.onsuccess?.() : r.onerror?.()));
      return r as unknown as IDBOpenDBRequest;
    },
  };
}

describe('delete all data in this browser (TASK-8.6.5)', () => {
  it("deletes this app's database, its own caches and its worker, and nothing of other sites", async () => {
    const factory = fakeFactory('success');
    const names = ['mma-0123456789abcdef', 'mma-fedcba9876543210', 'someone-else'];
    const caches = { keys: async () => names, delete: async (n: string) => names.includes(n) && n.startsWith('mma-') };
    const unregistered: number[] = [];
    const serviceWorker = { getRegistrations: async () => [{ unregister: async () => (unregistered.push(1), true) }] };
    const report = await eraseAllLocalData({ indexedDB: factory, caches, serviceWorker });
    expect(factory.deleted).toEqual([DB_NAME]);
    expect(report).toEqual({ database: 'deleted', caches: 2, workers: 1 });
    expect(unregistered).toHaveLength(1);
  });

  it('reports a refused deletion instead of claiming success, and works where features are missing', async () => {
    expect(await eraseAllLocalData({ indexedDB: fakeFactory('error') })).toEqual({ database: 'failed', caches: 0, workers: 0 });
    expect(await eraseAllLocalData({ indexedDB: fakeFactory('throw') })).toEqual({ database: 'failed', caches: 0, workers: 0 });
    expect(await eraseAllLocalData({})).toEqual({ database: 'none', caches: 0, workers: 0 });
    const broken = { keys: () => Promise.reject(new Error('denied')), delete: async () => true };
    expect(await eraseAllLocalData({ caches: broken })).toEqual({ database: 'none', caches: 0, workers: 0 });
  });
});
