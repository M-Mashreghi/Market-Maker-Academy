// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { roundText } from './RoundControls';
import { RunScreen } from './RunScreen';

beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const clock = () => screen.getByRole('region', { name: 'Session clock' });
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('round controls', () => {
  it('starts, pauses and resumes with one button, and time stands still while paused', () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    expect(clock()).toHaveTextContent('0:00 of 2:00 · Round 1 of 12 · 11 rounds left after this one');
    press('Start the clock');
    pass(12_000);
    expect(clock()).toHaveTextContent('0:12 of 2:00 · Round 2 of 12 · 10 rounds left');
    press('Pause');
    pass(60_000);
    expect(clock()).toHaveTextContent('0:12 of 2:00');
    expect(screen.getByRole('button', { name: 'Submit quote' })).toBeDisabled();
    expect(screen.getByText('The clock is paused. Resume it, or play one round, to place orders.')).toBeInTheDocument();
    press('Resume');
    pass(1_000);
    expect(clock()).toHaveTextContent('0:13 of 2:00');
  });

  it('plays a round at a time and says why nothing filled', () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    press('Play one round');
    expect(clock()).toHaveTextContent('0:10 of 2:00');
    expect(clock()).toHaveTextContent('Round 1: no fills. You had no open orders at the end of the round');
    press('Submit quote');
    press('Play one round');
    expect(clock()).toHaveTextContent('Round 2:');
  });

  it('ignores the second click of a double-click', () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    const step = screen.getByRole('button', { name: 'Play one round' });
    fireEvent.click(step, { detail: 1 });
    fireEvent.click(step, { detail: 2 });
    expect(clock()).toHaveTextContent('0:10 of 2:00');
    const submit = screen.getByRole('button', { name: 'Submit quote' });
    fireEvent.click(submit, { detail: 1 });
    fireEvent.click(submit, { detail: 2 });
    expect(screen.getByRole('region', { name: 'Your open orders' }).querySelectorAll('li').length).toBeLessThanOrEqual(2);
  });

  it('asks before ending early, then closes the desk', () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    press('Play one round');
    press('End session');
    press('Keep playing');
    press('End session');
    press('Yes, end it now');
    expect(clock()).toHaveTextContent('0:10 of 2:00 · Session over');
    expect(screen.queryByRole('button', { name: 'Play one round' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit quote' })).toBeDisabled();
    expect(screen.getByText('The session is over, so no more orders are accepted.')).toBeInTheDocument();
  });

  it('reaches the end on its own and stops its timer, also when the screen is left early', () => {
    const { unmount } = render(<RunScreen runId="storm-00010f10ffab" />);
    press('Start the clock');
    pass(95_000);
    expect(clock()).toHaveTextContent('1:30 of 1:30 · Session over');
    expect(vi.getTimerCount()).toBe(0);
    unmount();
    const second = render(<RunScreen runId="storm-00010f10ffab" />);
    press('Start the clock');
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    second.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('describes a waiting quote that nobody traded with', () => {
    expect(roundText({ round: 4, fills: [], openOrders: 2 })).toBe('Round 4: no fills. Nobody traded at your prices; your open orders are still waiting.');
  });
});
