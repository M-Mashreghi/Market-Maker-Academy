/**
 * Application shell placeholder (TASK-0.2). It intentionally shows no market
 * data: the deterministic engine does not exist yet, and the UI must never
 * display fake fills or P&L.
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
        <section aria-labelledby="status-heading" className="status">
          <h2 id="status-heading">Project status</h2>
          <p role="status">
            Early development. The simulated market engine is not built yet, so there is nothing to play today.
          </p>
        </section>
      </main>
      <footer className="site-footer">
        <p>All markets in this game are synthetic. Nothing here is investment advice.</p>
      </footer>
    </>
  );
}
