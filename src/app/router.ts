import { useSyncExternalStore } from 'react';
import { matchRoute, type RouteMatch } from './routes';

/**
 * Static-safe hash routing (TASK-0.6.2, ADR in docs/DEPLOYMENT.md).
 *
 * Routes live after `#/`, so the server only ever serves `index.html` and its
 * assets: a reload or a shared deep link such as `/Market-Maker-Academy/#/learn`
 * can never 404 on GitHub Pages or any other static host. There is no router
 * dependency; the hash is read through `useSyncExternalStore`.
 *
 * A hash that does not start with `#/` (for example the skip link target
 * `#main`) is an in-page anchor, not a route: the current route stays.
 */

/** Route path for a hash, or `null` when the hash is an in-page anchor. */
export function routePathFromHash(hash: string): string | null {
  if (hash === '' || hash === '#') return '/';
  if (hash.startsWith('#/')) return hash.slice(1);
  return null;
}

let lastRoutePath = '/';

function readRoutePath(): string {
  const path = routePathFromHash(window.location.hash);
  if (path !== null) lastRoutePath = path;
  return lastRoutePath;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** Current route path below the hash, e.g. `/learn`. Updates on `hashchange`. */
export function useRoutePath(): string {
  return useSyncExternalStore(subscribe, readRoutePath, () => '/');
}

export interface CurrentRoute {
  readonly path: string;
  /** `null` renders the in-app not-found state. */
  readonly match: RouteMatch | null;
}

export function useCurrentRoute(): CurrentRoute {
  const path = useRoutePath();
  return { path, match: matchRoute(path) };
}
