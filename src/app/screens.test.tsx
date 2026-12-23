// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { hrefFor, matchRoute, ROUTES } from './routes';
import { notFoundScreen, screenFor } from './screens';

afterEach(cleanup);

const SAMPLE = 'S01-demo_1';
function sampleHref(routeId: string, pattern: string) {
  const params = Object.fromEntries([...pattern.matchAll(/:([A-Za-z]+)/g)].map((m) => [m[1], SAMPLE]));
  return hrefFor(routeId, params);
}

describe('screens', () => {
  it.each(ROUTES.map((r) => [r.id, r.pattern] as const))('%s renders a heading, its state and no money figures', (id, pattern) => {
    const match = matchRoute(sampleHref(id, pattern));
    if (match === null) throw new Error(id);
    const content = screenFor(match);
    const { container } = render(<>{content.body}</>);
    expect(content.heading.length).toBeGreaterThan(2);
    expect(container.querySelector('h1')).toBeNull();
    // Every screen except Play, the Academy, Exams, Daily and Settings (which now show real choices) shows a status message.
    if (id !== 'play' && id !== 'learn' && id !== 'exams' && id !== 'daily' && id !== 'settings') expect(screen.getAllByRole('status').length + screen.queryAllByRole('alert').length).toBeGreaterThan(0);
    // Starting cash in a scenario's rules is a real number; signed amounts would be results, which no screen invents.
    expect(container.textContent).not.toMatch(/[+-]\$\s?\d|P&L|profit of|score of|rank(ed)? #?\d|sign (in|up)|log ?in|password|account required/i);
  });

  it.each([
    ['play-run', 'runId', 'Start a new run', '#/play'],
    ['result', 'runId', 'Start a new run', '#/play'],
    ['replay', 'runId', 'Start a new run', '#/play'],
    ['lesson', 'lessonId', 'Go to the Academy', '#/learn'],
    ['exam', 'examId', 'Go to Exams', '#/exams'],
  ])('%s names the unknown %s as text and links back', async (id, param, linkName, href) => {
    const match = matchRoute(hrefFor(id, { [param]: SAMPLE }));
    if (match === null) throw new Error(id);
    render(<>{screenFor(match).body}</>);
    // Result and replay first look in the saved runs, so they answer after the store has loaded.
    expect((await screen.findByText(SAMPLE)).tagName).toBe('CODE');
    expect(screen.getByRole('link', { name: linkName })).toHaveAttribute('href', href);
  });

  it('play explains a round in three steps before any mode is chosen', () => {
    const match = matchRoute('#/play');
    if (match === null) throw new Error('play');
    render(<>{screenFor(match).body}</>);
    const region = screen.getByRole('region', { name: 'How a round works' });
    expect(region.querySelectorAll('ol > li')).toHaveLength(3);
    expect(region.textContent).toMatch(/bid.*ask.*size/s);
    expect(region.textContent).toMatch(/No account, no real money/);
  });

  it('not-found shows the path as text with links to Home and Play', () => {
    const content = notFoundScreen('/<img src=x onerror=alert(1)>');
    const { container } = render(<>{content.body}</>);
    expect(content.heading).toBe('Page not found');
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('/<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '#/');
    expect(screen.getByRole('link', { name: 'Go to Play' })).toHaveAttribute('href', '#/play');
  });
});
