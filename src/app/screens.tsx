import type { ReactNode } from 'react';
import { QuickStart } from '../features/play/QuickStart';
import { Feedback, Panel } from '../shared/ui';
import { hrefFor, type RouteMatch } from './routes';

/**
 * Screen content per route (TASK-2.1.2). Screens whose features arrive in
 * later tasks render their documented empty state (docs/INFORMATION_ARCHITECTURE.md
 * section 1) truthfully: no placeholder numbers, scores, fills or P&L. Route
 * parameters are shown as text only (React escapes them) and are already
 * limited to `[A-Za-z0-9_-]{1,64}` by the router.
 */

export interface ScreenContent {
  /** Text of the single `h1`, also used in `document.title`. */
  readonly heading: string;
  readonly body: ReactNode;
}

function Links({ items }: { readonly items: readonly (readonly [string, string])[] }) {
  return (
    <ul className="screen-links">
      {items.map(([label, href]) => (
        <li key={href}>
          <a href={href}>{label}</a>
        </li>
      ))}
    </ul>
  );
}

const HOME = hrefFor('home');
const PLAY = hrefFor('play');
const LEARN = hrefFor('learn');
const EXAMS = hrefFor('exams');

export function notFoundScreen(path: string): ScreenContent {
  return {
    heading: 'Page not found',
    body: (
      <>
        <Feedback tone="warning">
          There is no screen at <code>{path}</code>. Check the link, or go to the home page or the play screen.
        </Feedback>
        <Links items={[['Go to the home page', HOME], ['Go to Play', PLAY]]} />
      </>
    ),
  };
}

export function screenFor(match: RouteMatch): ScreenContent {
  const { route, params } = match;
  switch (route.id) {
    case 'home':
      return {
        heading: 'Learn market making by playing',
        body: (
          <>
            <p>
              A free, open-source game where you quote buy and sell prices in a simulated market and learn from every
              fill. No account, no download and no real money.
            </p>
            <p>
              <a className="ui-button ui-button--primary link-button" href={PLAY}>
                Play free
              </a>
            </p>
            <Panel title="Project status">
              <Feedback tone="info">
                Early development. The simulated market engine is built and tested, but there is no playable screen
                yet.
              </Feedback>
            </Panel>
          </>
        ),
      };
    case 'play':
      return {
        heading: 'Play',
        body: (
          <>
            <p>Choose a game mode, read its rules, then quote a bid and an ask in a simulated market.</p>
            <QuickStart />
            <Feedback tone="info">
              No game mode is available yet: the trading screen is still being built. Meanwhile, the Academy explains
              the basics.
            </Feedback>
            <Links items={[['Go to the Academy', LEARN]]} />
          </>
        ),
      };
    case 'play-run':
      return {
        heading: 'Trading desk',
        body: (
          <>
            <Feedback tone="warning">
              No run <code>{params.runId}</code> exists in this browser.
            </Feedback>
            <Links items={[['Start a new run', PLAY]]} />
          </>
        ),
      };
    case 'result':
      return {
        heading: 'Debrief',
        body: (
          <>
            <Feedback tone="warning">
              No finished run <code>{params.runId}</code> exists in this browser, so there is nothing to debrief.
            </Feedback>
            <Links items={[['Start a new run', PLAY]]} />
          </>
        ),
      };
    case 'learn':
      return {
        heading: 'Academy',
        body: (
          <>
            <p>Eight levels, from what a bid and an ask are to quantitative quoting models.</p>
            <Feedback tone="info">No lessons are published yet. Your progress will be stored only in this browser.</Feedback>
          </>
        ),
      };
    case 'lesson':
      return {
        heading: 'Lesson',
        body: (
          <>
            <Feedback tone="warning">
              There is no lesson <code>{params.lessonId}</code>.
            </Feedback>
            <Links items={[['Go to the Academy', LEARN]]} />
          </>
        ),
      };
    case 'scenarios':
      return {
        heading: 'Scenarios',
        body: (
          <>
            <p>Ten market situations, from a calm market to a volatility storm, each with a fixed seed.</p>
            <Feedback tone="info">No scenarios are available to start yet.</Feedback>
            <Links items={[['Go to Play', PLAY]]} />
          </>
        ),
      };
    case 'exams':
      return {
        heading: 'Exams',
        body: (
          <>
            <p>Knowledge tests and timed decision challenges, graded the same way every time.</p>
            <Feedback tone="info">No exams are available yet. No attempts yet.</Feedback>
          </>
        ),
      };
    case 'exam':
      return {
        heading: 'Exam session',
        body: (
          <>
            <Feedback tone="warning">
              There is no exam <code>{params.examId}</code>.
            </Feedback>
            <Links items={[['Go to Exams', EXAMS]]} />
          </>
        ),
      };
    case 'replay':
      return {
        heading: 'Replay',
        body: (
          <>
            <Feedback tone="warning">
              No run <code>{params.runId}</code> exists in this browser, so there is nothing to replay.
            </Feedback>
            <Links items={[['Start a new run', PLAY]]} />
          </>
        ),
      };
    case 'daily':
      return {
        heading: 'Daily challenge',
        body: (
          <>
            <p>One seeded challenge per UTC day. Scores are self-reported; there is no global leaderboard.</p>
            <Feedback tone="info">The daily challenge is not available yet.</Feedback>
          </>
        ),
      };
    case 'stats':
      return {
        heading: 'My progress',
        body: (
          <>
            <Feedback tone="info">
              No local history yet. Finished runs, lessons and exams will appear here, stored only in this browser.
            </Feedback>
            <Links items={[['Go to Play', PLAY]]} />
          </>
        ),
      };
    case 'settings':
      return {
        heading: 'Settings',
        body: (
          <>
            <p>Theme, motion and your local records.</p>
            <Feedback tone="info">Settings are not available yet. The app follows your system theme and motion preference.</Feedback>
          </>
        ),
      };
    default:
      return {
        heading: route.title,
        body: <Feedback tone="info">This screen is not built yet.</Feedback>,
      };
  }
}
