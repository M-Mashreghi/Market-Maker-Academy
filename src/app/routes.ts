/**
 * Route catalog (TASK-0.5). This is the single source of truth for the screen
 * map documented in docs/INFORMATION_ARCHITECTURE.md. TASK-2.1 wires these
 * entries into the running shell; TASK-0.6 decides the static-safe router.
 *
 * Every path is hash-safe (served as `#/path`) so the static build works on any
 * sub-path without server rewrites. No route requires an account: the
 * `requiresAccount` field is the literal type `false` so adding an account gate
 * is a type error, not a review comment.
 */

export type RouteArea = 'home' | 'play' | 'academy' | 'scenarios' | 'exam' | 'replay' | 'challenge' | 'stats' | 'settings';

export type RouteScope = 'v0.1' | 'v0.5' | 'v0.7' | 'v1';

export interface RouteSpec {
  readonly id: string;
  /** Path pattern below the hash, e.g. `/play/:runId`. */
  readonly pattern: string;
  readonly area: RouteArea;
  readonly title: string;
  /** Screen-level success criterion: what a user must be able to accomplish. */
  readonly success: string;
  /** Required empty or error state. */
  readonly emptyState: string;
  readonly scope: RouteScope;
  /** Shown in the primary navigation. Parameterized routes never are. */
  readonly inPrimaryNav: boolean;
  readonly requiresAccount: false;
}

export const ROUTES: readonly RouteSpec[] = [
  {
    id: 'home',
    pattern: '/',
    area: 'home',
    title: 'Home',
    success: 'Understand what the game is and reach a playable mode in one activation of "Play free".',
    emptyState: 'While no engine exists, state honestly that nothing is playable yet.',
    scope: 'v0.1',
    inPrimaryNav: true,
    requiresAccount: false,
  },
  {
    id: 'play',
    pattern: '/play',
    area: 'play',
    title: 'Play',
    success: 'Choose Classic, Volatility Storm or Informed Traders by keyboard or pointer and read the rules first.',
    emptyState: 'If no mode is available, explain why and link to the academy.',
    scope: 'v0.1',
    inPrimaryNav: true,
    requiresAccount: false,
  },
  {
    id: 'play-run',
    pattern: '/play/:runId',
    area: 'play',
    title: 'Trading desk',
    success: 'Quote a bid and ask with size, advance the market and see every fill or explicit non-fill with cash and inventory deltas.',
    emptyState: 'Unknown run id shows a not-found message with a link to start a new run.',
    scope: 'v0.1',
    inPrimaryNav: false,
    requiresAccount: false,
  },
  {
    id: 'result',
    pattern: '/result/:runId',
    area: 'play',
    title: 'Debrief',
    success: 'Read final equity, profit or loss, fills, drawdown and one evidence-backed mistake, then replay or retry the same seed.',
    emptyState: 'A run with no fills explains why nothing traded instead of showing zeros alone.',
    scope: 'v0.1',
    inPrimaryNav: false,
    requiresAccount: false,
  },
  {
    id: 'learn',
    pattern: '/learn',
    area: 'academy',
    title: 'Academy',
    success: 'Find a lesson from levels 1 to 8 and see local progress for each.',
    emptyState: 'With no progress stored, every lesson shows "Not started" and storage-unavailable is explained.',
    scope: 'v0.5',
    inPrimaryNav: true,
    requiresAccount: false,
  },
  {
    id: 'lesson',
    pattern: '/learn/:lessonId',
    area: 'academy',
    title: 'Lesson',
    success: 'Study, interact with a parameter, answer a check and record progress locally.',
    emptyState: 'Unknown lesson id shows an in-app not-found message with a link to the academy.',
    scope: 'v0.5',
    inPrimaryNav: false,
    requiresAccount: false,
  },
  {
    id: 'scenarios',
    pattern: '/scenarios',
    area: 'scenarios',
    title: 'Scenarios',
    success: 'Filter scenarios S01 to S10 by difficulty and duration and start one.',
    emptyState: 'A filter with no match offers a one-click reset.',
    scope: 'v0.5',
    inPrimaryNav: true,
    requiresAccount: false,
  },
  {
    id: 'exams',
    pattern: '/exams',
    area: 'exam',
    title: 'Exams',
    success: 'Choose a knowledge test or a timed decision challenge and read its rules before starting.',
    emptyState: 'No exam history shows "No attempts yet".',
    scope: 'v0.5',
    inPrimaryNav: true,
    requiresAccount: false,
  },
  {
    id: 'exam',
    pattern: '/exams/:examId',
    area: 'exam',
    title: 'Exam session',
    success: 'Answer every question, submit, then see deterministic grading with per-question review.',
    emptyState: 'Invalid numeric answers are rejected with the accepted format before grading.',
    scope: 'v0.5',
    inPrimaryNav: false,
    requiresAccount: false,
  },
  {
    id: 'replay',
    pattern: '/replay/:runId',
    area: 'replay',
    title: 'Replay',
    success: 'Step, pause and scrub through events and inspect each fill; the replay digest matches the original run.',
    emptyState: 'A damaged or mismatched import is rejected with the failing field named.',
    scope: 'v0.7',
    inPrimaryNav: false,
    requiresAccount: false,
  },
  {
    id: 'daily',
    pattern: '/daily',
    area: 'challenge',
    title: 'Daily challenge',
    success: 'Play the UTC-day seeded challenge and copy a self-reported, unverified share code.',
    emptyState: 'Cross-midnight changes are labeled; there is no global leaderboard.',
    scope: 'v1',
    inPrimaryNav: true,
    requiresAccount: false,
  },
  {
    id: 'challenge',
    pattern: '/challenge/:code',
    area: 'challenge',
    title: 'Challenge',
    success: 'Open a shared challenge link and play the same market (scenario and seed); the link carries no score.',
    emptyState: 'A mistyped, changed or unknown code is refused with the reason and a link to the daily challenge.',
    scope: 'v1',
    inPrimaryNav: false,
    requiresAccount: false,
  },
  {
    id: 'stats',
    pattern: '/stats',
    area: 'stats',
    title: 'My progress',
    success: 'See local personal history, mastery and personal bests stored only in this browser.',
    emptyState: 'No local history shows how to create some by playing, never placeholder numbers.',
    scope: 'v1',
    inPrimaryNav: true,
    requiresAccount: false,
  },
  {
    id: 'settings',
    pattern: '/settings',
    area: 'settings',
    title: 'Settings',
    success: 'Change theme and motion preferences, export, import and delete local records.',
    emptyState: 'If storage is unavailable, explain the guest-only fallback.',
    scope: 'v1',
    inPrimaryNav: true,
    requiresAccount: false,
  },
] as const;

/** Allowed characters for any `:param` segment: bounded, URL-safe, no traversal. */
const PARAM_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export interface RouteMatch {
  readonly route: RouteSpec;
  readonly params: Readonly<Record<string, string>>;
}

/**
 * Match a hash path (with or without the leading `#`) against the catalog.
 * Returns `null` for unknown paths and for parameters outside PARAM_PATTERN,
 * so callers render the in-app not-found state.
 */
export function matchRoute(rawPath: string): RouteMatch | null {
  const withoutHash = rawPath.startsWith('#') ? rawPath.slice(1) : rawPath;
  const pathOnly = withoutHash.split('?')[0] ?? '';
  const normalized = pathOnly === '' ? '/' : pathOnly.replace(/\/+$/, '') || '/';
  if (!normalized.startsWith('/')) return null;
  const segments = normalized.split('/').slice(1).filter((s) => s !== '');

  for (const route of ROUTES) {
    const patternSegments = route.pattern.split('/').slice(1).filter((s) => s !== '');
    if (patternSegments.length !== segments.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < patternSegments.length; i += 1) {
      const expected = patternSegments[i] ?? '';
      const actual = segments[i] ?? '';
      if (expected.startsWith(':')) {
        if (!PARAM_PATTERN.test(actual)) {
          ok = false;
          break;
        }
        params[expected.slice(1)] = actual;
      } else if (expected !== actual) {
        ok = false;
        break;
      }
    }
    if (ok) return { route, params };
  }
  return null;
}

/** Build the hash href for a route, validating parameters. */
export function hrefFor(routeId: string, params: Readonly<Record<string, string>> = {}): string {
  const route = ROUTES.find((r) => r.id === routeId);
  if (!route) throw new Error(`Unknown route id "${routeId}".`);
  const path = route.pattern.replace(/:([A-Za-z]+)/g, (_, name: string) => {
    const value = params[name];
    if (value === undefined || !PARAM_PATTERN.test(value)) {
      throw new Error(`Route "${routeId}" needs a valid "${name}" (letters, digits, "_" or "-", 1-64 characters).`);
    }
    return value;
  });
  return `#${path}`;
}
