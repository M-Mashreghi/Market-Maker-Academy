import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { buildVersion, CACHE_PREFIX, serviceWorkerSource } from './serviceWorker.ts';

/** Runs the generated worker against fake browser objects and returns its event handlers. */
function load(source: string, existingCaches: string[] = []) {
  const handlers: Record<string, (e: unknown) => void> = {};
  const store = new Map<string, Map<string, string>>(existingCaches.map((k) => [k, new Map()]));
  const network: string[] = [];
  let skipped = false;
  let claimed = false;
  const caches = {
    open: async (name: string) => {
      const c = store.get(name) ?? new Map<string, string>();
      store.set(name, c);
      return { addAll: async (urls: string[]) => urls.forEach((u) => c.set(u, `cached ${u}`)) };
    },
    keys: async () => [...store.keys()],
    delete: async (name: string) => store.delete(name),
    match: async (req: string | { url: string }, opts: { cacheName: string }) => {
      const url = typeof req === 'string' ? req : new URL(req.url).pathname.replace(/^\//, '') || './';
      return store.get(opts.cacheName)?.get(url);
    },
  };
  const self = {
    location: { origin: 'https://example.test' },
    addEventListener: (type: string, fn: (e: unknown) => void) => (handlers[type] = fn),
    skipWaiting: () => (skipped = true),
    clients: { claim: async () => void (claimed = true) },
  };
  const fetchFn = async (req: { url: string }) => {
    network.push(req.url);
    return `network ${req.url}`;
  };
  // The worker runs in a separate script context with only these browser objects.
  runInNewContext(source, { self, caches, fetch: fetchFn, URL });
  const run = async (type: string, event: Record<string, unknown>) => {
    let pending: Promise<unknown> = Promise.resolve();
    handlers[type]?.({ ...event, waitUntil: (p: Promise<unknown>) => (pending = p), respondWith: (p: Promise<unknown>) => (pending = p) });
    return pending;
  };
  return { run, store, network, skipped: () => skipped, claimed: () => claimed };
}

describe('generated service worker (TASK-8.4.1, 8.4.2, 8.4.4)', () => {
  const files = ['assets/index-abc.js', 'assets/index-def.css', 'icon.svg', 'manifest.webmanifest'];

  it('version changes whenever a file name or content changes, and only then', () => {
    const a = buildVersion({ 'a.js': 'one', 'b.css': 'two' });
    expect(buildVersion({ 'b.css': 'two', 'a.js': 'one' })).toBe(a);
    expect(buildVersion({ 'a.js': 'one!', 'b.css': 'two' })).not.toBe(a);
    expect(buildVersion({ 'c.js': 'one', 'b.css': 'two' })).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{16}$/);
    expect(() => serviceWorkerSource('nothex', files)).toThrow();
    expect(() => serviceWorkerSource(a, ['../secret'])).toThrow();
    expect(() => serviceWorkerSource(a, ['https://other.test/x.js'])).toThrow();
  });

  it('installs the shell and every built file, then serves them offline', async () => {
    const version = buildVersion({ x: '1' });
    const sw = load(serviceWorkerSource(version, files));
    await sw.run('install', {});
    expect([...(sw.store.get(CACHE_PREFIX + version)?.keys() ?? [])]).toEqual(['./', ...files]);
    expect(sw.skipped()).toBe(false);
    // Navigations get the cached shell (hash routes), assets come from the cache: no network at all.
    expect(await sw.run('fetch', { request: { method: 'GET', mode: 'navigate', url: 'https://example.test/' } })).toBe('cached ./');
    expect(await sw.run('fetch', { request: { method: 'GET', mode: 'no-cors', url: 'https://example.test/assets/index-abc.js' } })).toBe('cached assets/index-abc.js');
    expect(sw.network).toEqual([]);
  });

  it('activating a new version deletes older versions of this app only, and leaves other requests alone', async () => {
    const version = buildVersion({ x: '2' });
    const sw = load(serviceWorkerSource(version, files), [`${CACHE_PREFIX}0000000000000000`, 'someone-else']);
    await sw.run('install', {});
    await sw.run('activate', {});
    expect([...sw.store.keys()].sort()).toEqual([CACHE_PREFIX + version, 'someone-else'].sort());
    expect(sw.claimed()).toBe(true);
    await sw.run('message', { data: 'SKIP_WAITING' });
    expect(sw.skipped()).toBe(true);
    // POSTs and other origins are never handled or cached.
    expect(await sw.run('fetch', { request: { method: 'POST', mode: 'cors', url: 'https://example.test/x' } })).toBeUndefined();
    expect(await sw.run('fetch', { request: { method: 'GET', mode: 'cors', url: 'https://other.test/x.js' } })).toBeUndefined();
  });
});
