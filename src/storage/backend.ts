/**
 * Browser-local key-value storage (ARCHITECTURE.md "Persistence"). IndexedDB
 * when the browser allows it; otherwise an in-memory store for this tab, so a
 * private window or a blocked database never breaks the app. Nothing here
 * talks to a network.
 */
export interface StorageBackend {
  /** 'indexeddb' saves across reloads; 'memory' lasts until the tab closes. */
  readonly kind: 'indexeddb' | 'memory';
  get(key: string): Promise<unknown>;
  set(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
}

export function memoryBackend(): StorageBackend {
  const data = new Map<string, unknown>();
  return {
    kind: 'memory',
    get: async (key) => (data.has(key) ? structuredClone(data.get(key)) : undefined),
    set: async (key, value) => void data.set(key, structuredClone(value)),
    delete: async (key) => void data.delete(key),
  };
}

export const DB_NAME = 'market-maker-academy';
const STORE = 'records';

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB request failed'));
  });
}

export async function openIndexedDb(factory: IDBFactory): Promise<StorageBackend> {
  const open = factory.open(DB_NAME, 1);
  open.onupgradeneeded = () => {
    if (!open.result.objectStoreNames.contains(STORE)) open.result.createObjectStore(STORE);
  };
  const db = await request(open);
  // Let "Delete all data in this browser" remove the database instead of waiting on this open connection.
  db.onversionchange = () => db.close();
  const run = <T>(mode: IDBTransactionMode, act: (s: IDBObjectStore) => IDBRequest<T>) => request(act(db.transaction(STORE, mode).objectStore(STORE)));
  return {
    kind: 'indexeddb',
    get: (key) => run('readonly', (s) => s.get(key)),
    set: async (key, value) => void (await run('readwrite', (s) => s.put(value, key))),
    delete: async (key) => void (await run('readwrite', (s) => s.delete(key))),
  };
}

/** IndexedDB if it opens, else memory. Never throws. */
export async function openBestBackend(factory: IDBFactory | undefined = globalThis.indexedDB): Promise<StorageBackend> {
  if (factory === undefined) return memoryBackend();
  try {
    return await openIndexedDb(factory);
  } catch {
    return memoryBackend();
  }
}
