/**
 * Offline support (TASK-8.4): a build-time service worker with a versioned
 * precache. The Vite plugin lists every file the build emits (the hashed
 * scripts carry all built-in lessons, questions and scenarios), derives a
 * version from their names and contents, and writes `sw.js` next to
 * `index.html`.
 *
 * The worker only reads this app's own files with GET requests on the same
 * origin. It never sends anything anywhere and never caches other sites.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';

export const CACHE_PREFIX = 'mma-';

/** A version that changes whenever any precached file's name or content changes. */
export function buildVersion(files: Readonly<Record<string, string | Uint8Array>>): string {
  const hash = createHash('sha256');
  for (const name of Object.keys(files).sort()) {
    hash.update(name);
    hash.update('\0');
    hash.update(files[name] ?? '');
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

/** The worker's source. `precache` are paths relative to the worker's scope. */
export function serviceWorkerSource(version: string, precache: readonly string[]): string {
  if (!/^[0-9a-f]{16}$/.test(version)) throw new Error('service worker version must be 16 hex digits');
  for (const p of precache) if (!/^[\w./-]+$/.test(p) || p.startsWith('/') || p.includes('..')) throw new Error(`unsafe precache path: ${p}`);
  return `// Market Maker Academy service worker, generated at build time (config/serviceWorker.ts).
// Version ${version}. Same-origin GET requests for this app's own files only.
const CACHE = ${JSON.stringify(CACHE_PREFIX + version)};
const PRECACHE = ${JSON.stringify(['./', ...precache])};

self.addEventListener('install', (event) => {
  // Fill the new cache, then wait: the page offers "Reload to update" instead of switching under the player.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)));
});

self.addEventListener('activate', (event) => {
  // Remove every older version of this app's cache, and nothing else.
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(${JSON.stringify(CACHE_PREFIX)}) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    // The app uses hash routes, so every page is the cached shell; the network is tried only when the shell is missing.
    // ignoreVary: the server may send Vary: Origin, and module scripts are requested with an Origin header the precache request lacked.
    event.respondWith(caches.match('./', { cacheName: CACHE, ignoreVary: true }).then((hit) => hit || fetch(request)));
    return;
  }
  event.respondWith(caches.match(request, { cacheName: CACHE, ignoreVary: true }).then((hit) => hit || fetch(request)));
});
`;
}

/** Files copied from public/ that the shell needs offline. */
export const PUBLIC_PRECACHE = ['manifest.webmanifest', 'icon.svg'] as const;

/** Writes sw.js for production builds. Source maps are left out of the precache. */
export function serviceWorkerPlugin(publicDir = join(process.cwd(), 'public')): Plugin {
  return {
    name: 'mma-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const files: Record<string, string | Uint8Array> = {};
      for (const name of PUBLIC_PRECACHE) files[name] = readFileSync(join(publicDir, name));
      for (const [name, item] of Object.entries(bundle)) {
        if (name.endsWith('.map') || name === 'sw.js') continue;
        files[name] = item.type === 'chunk' ? item.code : item.source;
      }
      const precache = Object.keys(files).filter((n) => n !== 'index.html').sort();
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: serviceWorkerSource(buildVersion(files), precache) });
    },
  };
}
