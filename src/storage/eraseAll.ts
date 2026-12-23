import { DB_NAME } from './backend';

/**
 * Delete everything this app keeps in the browser (TASK-8.6.5): the IndexedDB
 * database (progress, saved runs, history, preferences), the offline copy
 * (caches named `mma-...`) and the service worker registration. Nothing is
 * sent anywhere; other sites' data is never touched. The page should reload
 * afterwards so no copy stays in memory.
 */
export interface EraseTargets {
  readonly indexedDB?: Pick<IDBFactory, 'deleteDatabase'> | undefined;
  readonly caches?: Pick<CacheStorage, 'keys' | 'delete'> | undefined;
  readonly serviceWorker?: { getRegistrations(): Promise<ReadonlyArray<{ unregister(): Promise<boolean> }>> } | undefined;
}

export interface EraseReport {
  readonly database: 'deleted' | 'none' | 'failed';
  readonly caches: number;
  readonly workers: number;
}

export const CACHE_PREFIX = 'mma-';

function deleteDatabase(factory: Pick<IDBFactory, 'deleteDatabase'>): Promise<'deleted' | 'failed'> {
  return new Promise((resolve) => {
    try {
      const r = factory.deleteDatabase(DB_NAME);
      r.onsuccess = () => resolve('deleted');
      r.onerror = () => resolve('failed');
      // Open connections close themselves on versionchange (backend.ts); success follows.
    } catch {
      resolve('failed');
    }
  });
}

export async function eraseAllLocalData(targets: EraseTargets = browserTargets()): Promise<EraseReport> {
  const database = targets.indexedDB === undefined ? 'none' : await deleteDatabase(targets.indexedDB);
  let caches = 0;
  if (targets.caches !== undefined) {
    const names = await targets.caches.keys().catch(() => [] as string[]);
    for (const name of names.filter((n) => n.startsWith(CACHE_PREFIX))) if (await targets.caches.delete(name).catch(() => false)) caches += 1;
  }
  let workers = 0;
  if (targets.serviceWorker !== undefined) {
    const regs = await targets.serviceWorker.getRegistrations().catch(() => []);
    for (const r of regs) if (await r.unregister().catch(() => false)) workers += 1;
  }
  return { database, caches, workers };
}

function browserTargets(): EraseTargets {
  const g = globalThis as { indexedDB?: IDBFactory; caches?: CacheStorage; navigator?: { serviceWorker?: ServiceWorkerContainer } };
  return { indexedDB: g.indexedDB, caches: g.caches, serviceWorker: g.navigator?.serviceWorker };
}
