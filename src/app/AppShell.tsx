import { OfflineNotice } from './OfflineNotice';
import { ISSUES_URL, SOURCE_URL } from './project';
import type { MouseEvent, ReactNode } from 'react';
import { hrefFor, ROUTES, type RouteArea } from './routes';

/** Primary navigation, in catalog order (docs/INFORMATION_ARCHITECTURE.md section 1). */
export const PRIMARY_NAV = ROUTES.filter((r) => r.inPrimaryNav);

export interface AppShellProps {
  /** Area of the current screen; its navigation entry gets `aria-current="page"`. `null` for not-found. */
  readonly activeArea: RouteArea | null;
  readonly children: ReactNode;
}

/**
 * Shared page frame (TASK-2.1): skip link, header with the primary navigation,
 * one focusable `main` and the synthetic-market footer. The navigation wraps on
 * narrow screens and is never hidden behind a menu button.
 */
export function AppShell({ activeArea, children }: AppShellProps) {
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
        <nav aria-label="Primary" className="primary-nav">
          <ul>
            {PRIMARY_NAV.map((route) => (
              <li key={route.id}>
                <a href={hrefFor(route.id)} aria-current={route.area === activeArea ? 'page' : undefined}>
                  {route.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="site-footer">
        <OfflineNotice />
        <p>All markets in this game are synthetic. Nothing here is investment advice.</p>
        <p>Free and open source. No account, no tracking and no real money.</p>
        <ul className="footer-links" aria-label="Project links">
          <li><a href={SOURCE_URL} rel="noopener noreferrer">Source code</a></li>
          <li><a href={ISSUES_URL} rel="noopener noreferrer">Report a problem or suggest an idea</a></li>
        </ul>
        <p>These links open the project's page on GitHub; this app sends nothing there.</p>
      </footer>
    </>
  );
}
