// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { Timer } from '../../app/sessionClock';
import { createMemoryProgress } from '../../content/progress';
import { DecisionExamSession } from './DecisionExamSession';
import { DECISION_EXAMS } from './decisionExams';

afterEach(cleanup);

function fakeTimer() {
  let time = 0;
  let tick: (() => void) | null = null;
  const timer: Timer = {
    now: () => time,
    every: (_ms, fn) => {
      tick = fn;
      return () => (tick = null);
    },
  };
  return {
    timer,
    pass: (ms: number) =>
      act(() => {
        time += ms;
        tick?.();
      }),
  };
}

const exam = DECISION_EXAMS[0] as (typeof DECISION_EXAMS)[number];

describe('timed decision exam session (TASK-5.4)', () => {
  it('states the rules, runs on the timed clock without pause, announces virtual time, and scores only after the end', async () => {
    const store = createMemoryProgress();
    const fake = fakeTimer();
    const user = userEvent.setup();
    const { container } = render(<DecisionExamSession exam={exam} store={store} timer={fake.timer} />);
    expect(screen.getByRole('heading', { name: 'Rules' })).toBeInTheDocument();
    expect(container).toHaveTextContent('once you start the clock it cannot be paused, there are no single rounds and no review stops, and the coach is off');
    expect(container).toHaveTextContent('examinventory01');
    expect(screen.getByText('No attempts yet.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open the exam desk' }));
    const time = screen.getByRole('region', { name: 'Exam time' });
    expect(time).toHaveTextContent('Time left: 2:00 of market time');
    expect(screen.queryByRole('button', { name: 'Play one round' })).toBeNull();
    expect(container).not.toHaveTextContent('Your score');
    expect(container).not.toHaveTextContent('How the score is made');

    await user.click(screen.getByRole('button', { name: 'Start the clock' }));
    expect(screen.queryByRole('button', { name: 'Pause' })).toBeNull();
    fake.pass(60_000);
    expect(time).toHaveTextContent('Time left: 1:00');
    expect(within(time).getByRole('status')).toHaveTextContent('1 minute left.');
    fake.pass(30_000);
    expect(within(time).getByRole('status')).toHaveTextContent('30 seconds left.');
    expect(container).not.toHaveTextContent('Your score');

    fake.pass(30_000);
    const heading = await screen.findByRole('heading', { name: 'Your score: 31.2 of 100' });
    expect(heading).toHaveFocus();
    const table = screen.getByRole('table', { name: 'How the score is made' });
    expect(within(table).getAllByRole('row')).toHaveLength(5);
    expect(table).toHaveTextContent('Participation0 of 10');
    expect(container).toHaveTextContent('Computed by replaying your 0 recorded actions on the same market');
    expect(screen.getByRole('link', { name: 'See the full debrief' })).toHaveAttribute('href', '#/result/inventory-examinventory01');
    expect(store.quizOf('decision-inventory')).toEqual({ attempts: 1, bestPercent: 31, lastPercent: 31 });

    await user.click(screen.getByRole('button', { name: 'Take the exam again' }));
    expect(screen.getByRole('region', { name: 'Exam time' })).toHaveTextContent('Time left: 2:00');
  });

  it('ending early asks first, then scores the time used', async () => {
    const store = createMemoryProgress();
    const fake = fakeTimer();
    const user = userEvent.setup();
    render(<DecisionExamSession exam={exam} store={store} timer={fake.timer} />);
    await user.click(screen.getByRole('button', { name: 'Open the exam desk' }));
    await user.click(screen.getByRole('button', { name: 'Start the clock' }));
    fake.pass(20_000);
    await user.click(screen.getByRole('button', { name: 'End session' }));
    expect(screen.queryByRole('heading', { name: /Your score/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Yes, end it now' }));
    await screen.findByRole('heading', { name: /^Your score: / });
    const used = screen.getByText('Time used').nextElementSibling;
    expect(used).toHaveTextContent('0:20 of 2:00');
  });
});
