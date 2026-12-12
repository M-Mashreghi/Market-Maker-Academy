import { Feedback, Panel } from '../shared/ui';
import { AppShell } from './AppShell';
import { useCurrentRoute } from './router';
import { hrefFor } from './routes';

/**
 * Application root. Routing is hash based (./router.ts) so the static build
 * survives reloads and deep links on any sub-path. Screens that are not built
 * yet say so; the UI never displays fake fills or P&L.
 */
export function App() {
  const { path, match } = useCurrentRoute();

  return (
    <AppShell activeArea={match?.route.area ?? null}>
      {match === null ? (
        <>
          <h1>Page not found</h1>
          <Feedback tone="warning">
            There is no screen at <code>{path}</code>. Check the link or go back to the home page.
          </Feedback>
          <p>
            <a href={hrefFor('home')}>Go to the home page</a>
          </p>
        </>
      ) : match.route.id === 'home' ? (
        <>
          <h1>Learn market making by playing</h1>
          <p>
            A free, open-source game where you quote buy and sell prices in a simulated market and learn from every
            fill. No account, no download and no real money.
          </p>
          <p>
            <a className="ui-button ui-button--primary link-button" href={hrefFor('play')}>
              Play free
            </a>
          </p>
          <Panel title="Project status">
            <Feedback tone="info">
              Early development. The simulated market engine is built and tested, but there is no playable screen yet.
            </Feedback>
          </Panel>
        </>
      ) : (
        <>
          <h1>{match.route.title}</h1>
          <Feedback tone="info">This screen is not built yet.</Feedback>
          <p>
            <a href={hrefFor('home')}>Go to the home page</a>
          </p>
        </>
      )}
    </AppShell>
  );
}
