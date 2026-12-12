import { AppShell } from './AppShell';
import { useCurrentRoute } from './router';
import { notFoundScreen, screenFor } from './screens';

/**
 * Application root. Routing is hash based (./router.ts) so the static build
 * survives reloads and deep links on any sub-path. Screens that are not built
 * yet show their documented empty state; the UI never displays fake fills or P&L.
 */
export function App() {
  const { path, match } = useCurrentRoute();
  const screen = match === null ? notFoundScreen(path) : screenFor(match);

  return (
    <AppShell activeArea={match?.route.area ?? null}>
      <h1>{screen.heading}</h1>
      {screen.body}
    </AppShell>
  );
}
