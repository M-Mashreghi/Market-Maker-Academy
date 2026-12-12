// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { routePathFromHash, useCurrentRoute } from './router';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

function setHash(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

describe('routePathFromHash', () => {
  it.each([
    ['', '/'],
    ['#', '/'],
    ['#/', '/'],
    ['#/learn', '/learn'],
    ['#/play/run-1', '/play/run-1'],
  ])('%j is route %j', (hash, path) => {
    expect(routePathFromHash(hash)).toBe(path);
  });

  it.each(['#main', '#top', '#learn'])('%j is an in-page anchor, not a route', (hash) => {
    expect(routePathFromHash(hash)).toBeNull();
  });
});

describe('useCurrentRoute', () => {
  it('follows hash changes and matches the catalog', () => {
    const { result } = renderHook(() => useCurrentRoute());
    expect(result.current.match?.route.id).toBe('home');
    setHash('#/learn');
    expect(result.current.match?.route.id).toBe('learn');
    setHash('#/play/S01-demo');
    expect(result.current.match?.route.id).toBe('play-run');
    expect(result.current.match?.params).toEqual({ runId: 'S01-demo' });
  });

  it('gives no match for unknown paths and invalid parameters', () => {
    const { result } = renderHook(() => useCurrentRoute());
    setHash('#/does-not-exist');
    expect(result.current.match).toBeNull();
    expect(result.current.path).toBe('/does-not-exist');
    setHash('#/play/..%2F..');
    expect(result.current.match).toBeNull();
  });

  it('keeps the current route when the hash is an in-page anchor', () => {
    const { result } = renderHook(() => useCurrentRoute());
    setHash('#/settings');
    setHash('#main');
    expect(result.current.match?.route.id).toBe('settings');
  });
});
