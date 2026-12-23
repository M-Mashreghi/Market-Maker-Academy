import { useEffect, useRef } from 'react';
import { AppShell } from './AppShell';
import { useCurrentRoute } from './router';
import { notFoundScreen, screenFor } from './screens';
import { appPreferences, applyMotion } from '../features/settings/preferences';

export const APP_NAME = 'Market Maker Academy';

/** `document.title` for a screen: the app name alone on Home, otherwise "<Screen> - Market Maker Academy". */
export function documentTitle(heading: string, isHome: boolean): string {
  return isHome ? APP_NAME : `${heading} - ${APP_NAME}`;
}

/**
 * Application root. Routing is hash based (./router.ts) so the static build
 * survives reloads and deep links on any sub-path. Screens that are not built
 * yet show their documented empty state; the UI never displays fake fills or P&L.
 *
 * On every route change after the first render, focus moves to the new `h1`
 * so keyboard and screen-reader users start at the new screen, and
 * `document.title` names the screen. The first render leaves focus alone.
 */
export function App() {
  const { path, match } = useCurrentRoute();
  const screen = match === null ? notFoundScreen(path) : screenFor(match);
  const title = documentTitle(screen.heading, match?.route.id === 'home');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownPath = useRef<string | null>(null);

  useEffect(() => {
    document.title = title;
  }, [title]);

  // The motion preference is a page-wide attribute the stylesheet reads (TASK-8.3.1).
  useEffect(() => {
    const prefs = appPreferences();
    const apply = () => applyMotion(prefs.get());
    apply();
    return prefs.subscribe(apply);
  }, []);

  useEffect(() => {
    if (shownPath.current !== null && shownPath.current !== path) headingRef.current?.focus();
    shownPath.current = path;
  }, [path]);

  return (
    <AppShell activeArea={match?.route.area ?? null}>
      <h1 ref={headingRef} tabIndex={-1}>
        {screen.heading}
      </h1>
      {screen.body}
    </AppShell>
  );
}
