import type { MouseEvent } from 'react';
import { Feedback, Panel } from '../shared/ui';
import { useCurrentRoute } from './router';
import { hrefFor } from './routes';

/**
 * Application shell. Routing is hash based (./router.ts) so the static build
 * survives reloads and deep links on any sub-path. Screens other than Home are
 * not built yet and say so; the full shell and navigation arrive in TASK-2.1.
 * The UI never displays fake fills or P&L.
 */
export function App() {
  const { path, match } = useCurrentRoute();

  // The skip link must not touch the hash: `#main` would replace the current route.
  const skipToMain = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    document.getElementById('main')?.focus();
  };

  return (
    <>
      <a className="skip-link" href="#main" onClick={skipToMain}>
        Skip to main content
      </a>
      <header className="site-header">
        <p className="brand">
          <a href={hrefFor('home')}>Market Maker Academy</a>
        </p>
      </header>
      <main id="main" tabIndex={-1}>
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
            <Panel title="Project status">
              <Feedback tone="info">
                Early development. The simulated market engine is built and tested, but there is no playable screen
                yet.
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
      </main>
      <footer className="site-footer">
        <p>All markets in this game are synthetic. Nothing here is investment advice.</p>
      </footer>
    </>
  );
}
