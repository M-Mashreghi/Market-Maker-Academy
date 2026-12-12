import { describe, expect, it } from 'vitest';
import { hrefFor, matchRoute, ROUTES } from './routes';

describe('route catalog', () => {
  it('covers every required area: home, academy, play, challenge, replay, exam, stats and settings', () => {
    const areas = new Set(ROUTES.map((r) => r.area));
    for (const area of ['home', 'academy', 'play', 'challenge', 'replay', 'exam', 'stats', 'settings'] as const) {
      expect(areas.has(area)).toBe(true);
    }
  });

  it('never requires an account on any route', () => {
    expect(ROUTES.filter((r) => r.requiresAccount !== false)).toEqual([]);
    expect(ROUTES.some((r) => /sign[- ]?(in|up)|log[- ]?in|account/i.test(r.pattern))).toBe(false);
  });

  it('has unique ids and patterns, and a success criterion and empty state for each screen', () => {
    expect(new Set(ROUTES.map((r) => r.id)).size).toBe(ROUTES.length);
    expect(new Set(ROUTES.map((r) => r.pattern)).size).toBe(ROUTES.length);
    for (const route of ROUTES) {
      expect(route.success.length).toBeGreaterThan(20);
      expect(route.emptyState.length).toBeGreaterThan(10);
    }
  });

  it('keeps parameterized routes out of the primary navigation', () => {
    for (const route of ROUTES) {
      if (route.pattern.includes(':')) expect(route.inPrimaryNav).toBe(false);
    }
  });

  it('round-trips every route through hrefFor and matchRoute', () => {
    for (const route of ROUTES) {
      const params = Object.fromEntries([...route.pattern.matchAll(/:([A-Za-z]+)/g)].map((m) => [m[1], 'S01-demo_1']));
      const match = matchRoute(hrefFor(route.id, params));
      expect(match?.route.id).toBe(route.id);
      expect(match?.params).toEqual(params);
    }
  });
});

describe('matchRoute', () => {
  it.each([
    ['', 'home'],
    ['#', 'home'],
    ['#/', 'home'],
    ['#/play', 'play'],
    ['#/play/', 'play'],
    ['#/learn/L01', 'lesson'],
    ['#/exams/E1?attempt=2', 'exam'],
    ['#/replay/run_42', 'replay'],
  ])('matches %j to %s', (path, id) => {
    expect(matchRoute(path)?.route.id).toBe(id);
  });

  it.each([
    '#/unknown',
    '#/play/a/b',
    '#/learn/..',
    '#/learn/%2e%2e',
    '#/replay/<script>',
    `#/play/${'x'.repeat(65)}`,
    'play',
  ])('returns null for unknown or unsafe path %j', (path) => {
    expect(matchRoute(path)).toBeNull();
  });
});

describe('hrefFor', () => {
  it('builds hash hrefs', () => {
    expect(hrefFor('home')).toBe('#/');
    expect(hrefFor('lesson', { lessonId: 'L01' })).toBe('#/learn/L01');
  });

  it('rejects unknown ids and missing or unsafe parameters with an actionable message', () => {
    expect(() => hrefFor('login')).toThrow('Unknown route id "login".');
    expect(() => hrefFor('lesson')).toThrow(/needs a valid "lessonId"/);
    expect(() => hrefFor('lesson', { lessonId: '../x' })).toThrow(/needs a valid "lessonId"/);
  });
});
