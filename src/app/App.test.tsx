// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from './App';

afterEach(cleanup);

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
    expect(screen.getByRole('status')).toHaveTextContent(/not built yet/i);
    expect(container.textContent).not.toMatch(/\$\s?\d|P&L|profit of/i);
  });

  it('discloses that markets are synthetic', () => {
    render(<App />);
    expect(screen.getByText(/synthetic/i)).toBeInTheDocument();
  });
});
