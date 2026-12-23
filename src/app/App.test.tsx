// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ISSUES_URL, SOURCE_URL } from './project';
import { App } from './App';

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

function goTo(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

describe('App shell', () => {
  it('renders a single level-one heading and a main landmark', () => {
    render(<App />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main')).toBeInTheDocument();
  });

  it('offers a skip link that targets the main landmark', () => {
    render(<App />);
    const skip = screen.getByRole('link', { name: 'Skip to main content' });
    expect(skip).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it('states honestly that the game is not playable yet and shows no money figures', () => {
    const { container } = render(<App />);
    expect(screen.getByRole('main').querySelector('[role=status]')).toHaveTextContent(/play full sessions in \d+ scenarios/i);
    expect(container.textContent).not.toMatch(/\$\s?\d|P&L|profit of/i);
  });

  it('discloses that markets are synthetic', () => {
    render(<App />);
    expect(screen.getByText(/synthetic/i)).toBeInTheDocument();
  });

  it('offers unobtrusive source and feedback links in the footer (TASK-7.5.4)', () => {
    render(<App />);
    const links = screen.getByRole('list', { name: 'Project links' });
    expect(within(links).getByRole('link', { name: 'Source code' })).toHaveAttribute('href', SOURCE_URL);
    expect(within(links).getByRole('link', { name: 'Report a problem or suggest an idea' })).toHaveAttribute('href', ISSUES_URL);
    for (const a of within(links).getAllByRole('link')) expect(a).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders a known route from the hash with its content', () => {
    render(<App />);
    goTo('#/learn');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Academy');
    expect(screen.getByRole('heading', { level: 2, name: 'Level 1: Market basics' })).toBeInTheDocument();
    expect(screen.getByText('Start here:', { exact: false }).querySelector('a')).toHaveAttribute('href', '#/learn/L01');
    expect(screen.getAllByRole('link', { name: 'Bid, Ask and Midprice' }).every((a) => a.getAttribute('href') === '#/learn/L01')).toBe(true);
  });

  it('renders an in-app not-found state for unknown routes with a way home', () => {
    render(<App />);
    goTo('#/nowhere');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Page not found');
    expect(screen.getByText('/nowhere')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '#/');
    expect(screen.getByRole('link', { name: 'Go to Play' })).toHaveAttribute('href', '#/play');
  });

  it('skip link focuses main without replacing the current route', () => {
    render(<App />);
    goTo('#/settings');
    fireEvent.click(screen.getByRole('link', { name: 'Skip to main content' }));
    expect(screen.getByRole('main')).toHaveFocus();
    expect(window.location.hash).toBe('#/settings');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Settings');
  });

  it('shows the primary navigation in catalog order and marks the current area', () => {
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Primary' });
    const links = Array.from(nav.querySelectorAll('a'));
    expect(links.map((a) => a.textContent)).toEqual(['Home', 'Play', 'Academy', 'Scenarios', 'Exams', 'Daily challenge', 'My progress', 'Settings']);
    expect(links.map((a) => a.getAttribute('href'))).toEqual(['#/', '#/play', '#/learn', '#/scenarios', '#/exams', '#/daily', '#/stats', '#/settings']);
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe('Home');
    goTo('#/learn/L1-basics');
    expect(nav.querySelector('[aria-current="page"]')?.textContent).toBe('Academy');
    goTo('#/nowhere');
    expect(nav.querySelector('[aria-current="page"]')).toBeNull();
  });

  it('offers "Play free" on the landing page, linking to the play screen', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Play free' })).toHaveAttribute('href', '#/play');
  });

  it('names the screen in the document title', () => {
    render(<App />);
    expect(document.title).toBe('Market Maker Academy');
    goTo('#/exams');
    expect(document.title).toBe('Exams - Market Maker Academy');
    goTo('#/nowhere');
    expect(document.title).toBe('Page not found - Market Maker Academy');
  });

  it('moves focus to the new heading on route change but not on first render', () => {
    render(<App />);
    expect(screen.getByRole('heading', { level: 1 })).not.toHaveFocus();
    goTo('#/scenarios');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Scenarios');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  });

  it('has one banner, primary navigation, main and contentinfo landmark on every route', () => {
    render(<App />);
    for (const hash of ['#/', '#/play', '#/learn', '#/result/r1', '#/nowhere']) {
      goTo(hash);
      expect(screen.getAllByRole('banner')).toHaveLength(1);
      expect(screen.getAllByRole('navigation')).toHaveLength(1);
      expect(screen.getAllByRole('main')).toHaveLength(1);
      expect(screen.getAllByRole('contentinfo')).toHaveLength(1);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    }
  });
});
