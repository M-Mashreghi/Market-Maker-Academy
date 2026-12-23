import type { RefObject } from 'react';
import type { PublicRunView, ScenarioDefinition } from '../../core/types';
import { accountValue, riskAlerts, signedMoney } from '../account/account';

/** Desk panels a player jumps between; titles must match the panels' headings. */
export const DESK_SECTIONS = ['Your account', 'Your quote', 'Your open orders', 'Market depth', 'Price history', 'Event log'] as const;

/** Moves focus to the panel heading with this title, inside the desk, and scrolls it into view. */
export function jumpTo(root: HTMLElement | null, title: string): boolean {
  const heading = [...(root?.querySelectorAll<HTMLElement>('h2') ?? [])].find((h) => h.textContent === title);
  if (heading === undefined) return false;
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  heading.scrollIntoView?.({ block: 'start' });
  return true;
}

/**
 * The phone layout's summary and section jumps (TASK-8.2.2): position,
 * profit or loss and risk warnings at the top of the desk, and buttons that
 * move focus to each panel, so a long single-column desk is quick to cross.
 * It is deliberately not sticky: with large text a fixed strip would cover
 * the focused control (WCAG 2.4.11). Gains and losses carry a sign and a
 * word, never color alone (8.2.4). Not a live region, so it never announces
 * on every tick.
 */
export function DeskSummary({ view, scenario, root }: { readonly view: PublicRunView; readonly scenario: ScenarioDefinition; readonly root: RefObject<HTMLElement | null> }) {
  const value = accountValue(view, scenario);
  const alerts = riskAlerts(view, scenario).length;
  const direction = value.pnlMinor > 0 ? 'gain' : value.pnlMinor < 0 ? 'loss' : 'even';
  return (
    <div className="desk-summary">
      <p className="desk-summary__facts">
        <span>Position {view.portfolio.position} {Math.abs(view.portfolio.position) === 1 ? 'unit' : 'units'}</span>
        <span className={`desk-summary__pnl desk-summary__pnl--${direction}`}>
          Profit or loss {signedMoney(value.pnlMinor)} ({direction})
        </span>
        <span>{alerts === 0 ? 'No risk warnings' : `${alerts} risk ${alerts === 1 ? 'warning' : 'warnings'}: see Your account`}</span>
      </p>
      <nav aria-label="Desk sections">
        <ul className="desk-summary__jumps">
          {DESK_SECTIONS.map((title) => (
            <li key={title}>
              <button type="button" className="text-button" onClick={() => jumpTo(root.current, title)}>
                {title}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
