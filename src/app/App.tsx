import { Feedback, Panel } from '../shared/ui';

/**
 * Application shell placeholder. It intentionally shows no market data: the
 * deterministic engine does not exist yet, and the UI must never display fake
 * fills or P&L. Routing over the catalog in ./routes.ts arrives in TASK-2.1.
 */
export function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to main content
      </a>
      <header className="site-header">
        <p className="brand">Market Maker Academy</p>
      </header>
      <main id="main" tabIndex={-1}>
        <h1>Learn market making by playing</h1>
        <p>
          A free, open-source game where you quote buy and sell prices in a simulated market and learn from every
          fill. No account, no download and no real money.
        </p>
        <Panel title="Project status">
          <Feedback tone="info">
            Early development. The simulated market engine is not built yet, so there is nothing to play today.
          </Feedback>
        </Panel>
      </main>
      <footer className="site-footer">
        <p>All markets in this game are synthetic. Nothing here is investment advice.</p>
      </footer>
    </>
  );
}
