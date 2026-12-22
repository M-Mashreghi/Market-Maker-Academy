// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createMemoryProgress } from '../../content/progress';
import { AcademyIndex } from './AcademyIndex';
import { LessonPage } from './LessonPage';
import { fixtureAcademy } from './LessonView.test';
import type { ObserverFactory } from './useReadingProgress';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

/** A fake IntersectionObserver the test can drive. */
function fakeObserver() {
  let fire: IntersectionObserverCallback = () => {};
  const targets: Element[] = [];
  const factory: ObserverFactory = (callback) => {
    fire = callback;
    return { observe: (el: Element) => void targets.push(el), disconnect: () => void (targets.length = 0) };
  };
  const show = (index: number) => act(() => fire([{ isIntersecting: true, target: targets[index] } as unknown as IntersectionObserverEntry], {} as IntersectionObserver));
  return { factory, show, targets };
}

describe('LessonPage', () => {
  it('counts sections read as they come into view', () => {
    const academy = fixtureAcademy();
    const store = createMemoryProgress();
    const obs = fakeObserver();
    render(<LessonPage academy={academy} lesson={academy.lessons[0] as never} store={store} observerFactory={obs.factory} />);
    expect(obs.targets).toHaveLength(5);
    expect(screen.getByText(/sections read$/)).toHaveTextContent('0 of 5 sections read');
    obs.show(0);
    obs.show(3);
    obs.show(3);
    expect(screen.getByText(/sections read$/)).toHaveTextContent('2 of 5 sections read');
    expect(screen.getByRole('progressbar', { name: /Reading progress/ })).toHaveAttribute('value', '2');
  });

  it('links to the previous and next lessons and to the lesson list', () => {
    const academy = fixtureAcademy();
    render(<LessonPage academy={academy} lesson={academy.lessons[0] as never} store={createMemoryProgress()} observerFactory={null} />);
    const nav = within(screen.getByRole('navigation', { name: 'Lessons' }));
    expect(nav.queryByText(/^Previous/)).toBeNull();
    expect(nav.getByRole('link', { name: 'Next: Fixture: a lab lesson' })).toHaveAttribute('href', '#/learn/L91');
    cleanup();
    render(<LessonPage academy={academy} lesson={academy.lessons[1] as never} store={createMemoryProgress()} observerFactory={null} />);
    expect(screen.getByRole('link', { name: 'Previous: Fixture: a reading lesson' })).toHaveAttribute('href', '#/learn/L90');
    expect(screen.queryByText(/^Next/)).toBeNull();
  });

  it('names prerequisites and their status without locking the lesson', () => {
    const academy = fixtureAcademy();
    const store = createMemoryProgress();
    render(<LessonPage academy={academy} lesson={academy.lessons[1] as never} store={store} observerFactory={null} />);
    const box = screen.getByRole('complementary', { name: 'Before this lesson' });
    expect(box).toHaveTextContent('Before this lesson: Fixture: a reading lesson (not started). You can read this lesson anyway.');
    act(() => {
      for (let i = 0; i < 5; i += 1) store.markSeen('L90', i, 5);
    });
    expect(box).toHaveTextContent('Before this lesson: Fixture: a reading lesson (read).');
    expect(screen.getByRole('heading', { name: 'Run the market' })).toBeInTheDocument();
  });

  it('starts the practice game with a fresh seed', async () => {
    const academy = fixtureAcademy();
    render(<LessonPage academy={academy} lesson={academy.lessons[0] as never} store={createMemoryProgress()} observerFactory={null} randomBytes={() => new Uint8Array([0, 1, 15, 16, 255, 171])} />);
    await userEvent.click(screen.getByRole('button', { name: 'Play Classic' }));
    expect(window.location.hash).toBe('#/play/classic-00010f10ffab');
  });
});

describe('AcademyIndex', () => {
  it('lists levels, lessons with status and an alphabetical glossary', () => {
    const academy = fixtureAcademy();
    const store = createMemoryProgress();
    store.markSeen('L90', 0, 5);
    render(<AcademyIndex academy={academy} store={store} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Level 1: Fixtures' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Fixture: a reading lesson' }).at(-1)?.parentElement).toHaveTextContent('(3 min, in progress)');
    expect(screen.getByText('Continue reading:', { exact: false })).toHaveTextContent('Continue reading: Fixture: a reading lesson');
    expect(screen.getByRole('link', { name: 'Fixture: a lab lesson' }).parentElement).toHaveTextContent('(4 min, not started)');
    const terms = within(screen.getByRole('region', { name: 'Glossary' })).getAllByRole('term').map((t) => t.textContent);
    expect(terms).toEqual([...terms].sort((a, b) => (a ?? '').localeCompare(b ?? '', 'en')));
    expect(terms).toContain('Spread');
  });
});
