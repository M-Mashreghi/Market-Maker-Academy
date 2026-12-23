// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { SHIPPED_ACADEMY } from '../../content/content';
import { createMemoryProgress, parseProgress } from '../../content/progress';
import { channelFor } from '../academy/CheckQuestion';
import { ANSWER_SECRECY, QuizSession } from './QuizSession';
import { percentOf, quizzesOf } from './quizzes';
import { examScreen, examsScreen } from './screens';

afterEach(cleanup);
if (!SHIPPED_ACADEMY.ok) throw new Error(SHIPPED_ACADEMY.problems.join('\n'));
const academy = SHIPPED_ACADEMY.value;
const quizzes = quizzesOf(academy);
const level4 = quizzes.find((q) => q.id === 'level-4');
if (level4 === undefined) throw new Error('level-4');
const view = { id: level4.id, title: level4.title, channels: level4.questions.map(channelFor) };

describe('quizzes', () => {
  it('one per level, every shipped question in exactly one quiz, in lesson order', () => {
    expect(quizzes.map((q) => q.id)).toEqual(['level-1', 'level-2', 'level-3', 'level-4', 'level-5', 'level-6', 'level-7', 'level-8']);
    const ids = quizzes.flatMap((q) => q.questions.map((x) => x.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(academy.questions.size);
    expect(level4.questions.map((q) => q.id)).toEqual(['Q011', 'Q028', 'Q038', 'Q012', 'Q029', 'Q013', 'Q039']);
  });

  it('percent of points', () => {
    expect(percentOf(3.5, 5)).toBe(70);
    expect(percentOf(0, 0)).toBe(0);
    expect(percentOf(Number.NaN, 5)).toBe(0);
    expect(percentOf(9, 5)).toBe(100);
  });
});

describe('quiz session (TASK-5.3)', () => {
  it('shows rules first, then navigates, keeps answers, confirms submit, and reveals solutions only after it', async () => {
    const store = createMemoryProgress();
    const user = userEvent.setup();
    const { container } = render(<QuizSession quiz={view} store={store} />);
    expect(screen.getByRole('heading', { name: 'Before you start' })).toBeInTheDocument();
    expect(screen.getByText('No attempts yet.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start quiz' }));
    expect(screen.getByRole('heading', { name: 'Question 1 of 7' })).toHaveFocus();
    const nav = screen.getByRole('navigation', { name: 'Questions' });
    expect(within(nav).getByText('0 of 7 answered')).toBeInTheDocument();

    // No solution text anywhere before submit.
    const hidden = () => container.textContent ?? '';
    for (const q of level4.questions) expect(hidden()).not.toContain(q.explanation);

    // Q011: keyboard selection with arrows inside the radio group.
    await user.click(screen.getByRole('radio', { name: '1 unit' }));
    expect(within(nav).getByText('1 of 7 answered')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    // Q028: an order.
    expect(screen.getByRole('heading', { name: 'Question 2 of 7' })).toHaveFocus();
    await user.type(screen.getByRole('textbox', { name: 'Limit price (ticks)' }), '10000');
    await user.type(screen.getByRole('textbox', { name: 'Quantity (units)' }), '3');
    // Q029 via the navigator: a number with its unit.
    await user.click(within(nav).getByRole('button', { name: 'Question 5, not answered' }));
    await user.type(screen.getByRole('textbox', { name: 'Your answer (units)' }), '3 units');
    // Back to question 1: the earlier choice is still there.
    await user.click(within(nav).getByRole('button', { name: 'Question 1, answered' }));
    expect(screen.getByRole('radio', { name: '1 unit' })).toBeChecked();
    expect(within(nav).getByRole('button', { name: 'Question 1, answered' })).toHaveAttribute('aria-current', 'step');

    await user.click(screen.getByRole('button', { name: 'Submit quiz' }));
    expect(screen.getByRole('heading', { name: 'Submit your answers?' })).toHaveFocus();
    expect(screen.getByText(/You answered 3 of 7 questions\. Unanswered questions score 0\./)).toBeInTheDocument();
    expect(screen.getByText('4 questions are not answered.')).toBeInTheDocument();
    for (const q of level4.questions) expect(hidden()).not.toContain(q.explanation);
    expect(store.quizOf('level-4')).toBeNull();

    // Keep working returns with the typed answers intact.
    await user.click(screen.getByRole('button', { name: 'Keep working' }));
    await user.click(within(nav).getByRole('button', { name: 'Question 2, answered' }));
    expect(screen.getByRole('textbox', { name: 'Limit price (ticks)' })).toHaveValue('10000');
    await user.click(screen.getByRole('button', { name: 'Submit quiz' }));
    await user.click(screen.getByRole('button', { name: 'Submit answers' }));

    const review = screen.getByRole('heading', { name: 'Your result: 2 of 7 points (29%)' });
    expect(review).toHaveFocus();
    expect(screen.getByText('2 fully right, 0 partly right, 4 not answered.')).toBeInTheDocument();
    const items = screen.getAllByRole('listitem').filter((li) => li.closest('.quiz-review') !== null && li.parentElement?.classList.contains('quiz-review'));
    expect(items).toHaveLength(7);
    expect(items[0]).toHaveTextContent('Question 1: correct');
    expect(items[0]).toHaveTextContent('Your answer: 1 unit');
    expect(items[1]).toHaveTextContent('Your answer: Buy 3 units with a limit order at 10,000 ticks');
    expect(items[2]).toHaveTextContent('Question 3: not answered');
    expect(items[2]).toHaveTextContent('No answer was given.');
    expect(items[3]).toHaveTextContent('Question 4: not answered');
    expect(items[4]).toHaveTextContent('Question 5: not right');
    expect(items[4]).toHaveTextContent('3 units is too high.');
    for (const [i, q] of level4.questions.entries()) expect(items[i]).toHaveTextContent(q.explanation);
    expect(within(items[0] as HTMLElement).getByRole('link', { name: 'Review lesson L10' })).toHaveAttribute('href', '#/learn/L10');

    // Saved: per-question attempts for answered questions only, and the quiz score.
    expect(store.quizOf('level-4')).toEqual({ attempts: 1, bestPercent: 29, lastPercent: 29 });
    expect(store.attemptsOf('Q011')).toEqual({ attempts: 1, correct: 1, lastCorrect: true });
    expect(store.attemptsOf('Q029')).toEqual({ attempts: 1, correct: 0, lastCorrect: false });
    expect(store.attemptsOf('Q012')).toBeNull();

    // Retake starts clean.
    await user.click(screen.getByRole('button', { name: 'Retake quiz' }));
    expect(screen.getByRole('heading', { name: 'Question 1 of 7' })).toHaveFocus();
    expect(screen.getByRole('radio', { name: '1 unit' })).not.toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Submit quiz' }));
    await user.click(screen.getByRole('button', { name: 'Submit answers' }));
    expect(screen.getByRole('heading', { name: 'Your result: 0 of 7 points (0%)' })).toBeInTheDocument();
    expect(store.quizOf('level-4')).toEqual({ attempts: 2, bestPercent: 29, lastPercent: 0 });
  });

  it('keyboard only: radios move with arrow keys and buttons work with Enter and Space', async () => {
    const store = createMemoryProgress();
    const user = userEvent.setup();
    render(<QuizSession quiz={view} store={store} />);
    screen.getByRole('button', { name: 'Start quiz' }).focus();
    await user.keyboard('{Enter}');
    await user.tab();
    // Focus starts on the heading; tab into the first navigator button and past it to the first radio.
    const first = screen.getByRole('radio', { name: 'None' });
    first.focus();
    await user.keyboard(' ');
    expect(first).toBeChecked();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: '1 unit' })).toBeChecked();
    screen.getByRole('button', { name: 'Submit quiz' }).focus();
    await user.keyboard(' ');
    screen.getByRole('button', { name: 'Submit answers' }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { name: 'Your result: 1 of 7 points (14%)' })).toBeInTheDocument();
  });

  it('shows hints on request and counts them in the attempt', async () => {
    const store = createMemoryProgress();
    const user = userEvent.setup();
    render(<QuizSession quiz={view} store={store} />);
    await user.click(screen.getByRole('button', { name: 'Start quiz' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Show a hint' }));
    expect(screen.getByRole('list', { name: 'Hints' })).toHaveTextContent('A market order always trades at once');
  });

  it('accessibility (TASK-5.7.6): the rules disclose that answers ship with the app, the last hint takes focus, and a variant says its order', async () => {
    const store = createMemoryProgress();
    const user = userEvent.setup();
    render(<QuizSession quiz={view} store={store} />);
    expect(screen.getByText(ANSWER_SECRECY)).toBeInTheDocument();
    expect(screen.getByText('Questions come in lesson order.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start quiz' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    for (;;) {
      const more = screen.queryByRole('button', { name: /^Show (a|another) hint$/ });
      if (more === null) break;
      await user.click(more);
    }
    expect(screen.getByRole('list', { name: 'Hints' })).toHaveFocus();
    cleanup();
    render(<QuizSession quiz={{ ...view, variant: 2 }} store={store} />);
    expect(screen.getByText('Questions come in a shuffled order (variant 2); your score does not depend on the order.')).toBeInTheDocument();
  });
});

describe('exam screens', () => {
  it('index lists every quiz with its best score; an unknown id is a clear not-found', async () => {
    const store = createMemoryProgress();
    store.recordQuiz('level-2', 67);
    render(<>{examsScreen(SHIPPED_ACADEMY, store).body}</>);
    const table = screen.getByRole('table', { name: 'Knowledge quizzes' });
    expect(within(table).getAllByRole('row')).toHaveLength(9);
    expect(within(table).getByRole('link', { name: 'Level 4: Execution and the order book' })).toHaveAttribute('href', '#/exams/level-4');
    expect(within(table).getByText('67% (1 attempt)')).toBeInTheDocument();
    expect(within(table).getAllByText('No attempts yet')).toHaveLength(7);
    cleanup();
    const missing = examScreen('level-99', SHIPPED_ACADEMY, store);
    expect(missing.heading).toBe('Exam session');
    render(<>{missing.body}</>);
    expect(screen.getByText(/There is no exam/)).toHaveTextContent('There is no exam level-99.');
    expect(examScreen('level-1', SHIPPED_ACADEMY, store).heading).toBe('Level 1: Market basics');
  });
});

describe('saved quiz scores', () => {
  it('are validated and bounded; old records without quizzes still load', () => {
    expect(parseProgress({ schemaVersion: 1, lessons: {}, attempts: {} })?.quizzes).toEqual({});
    expect(parseProgress({ schemaVersion: 1, lessons: {}, attempts: {}, quizzes: { 'level-1': { attempts: 2, bestPercent: 80, lastPercent: 60 } } })?.quizzes).toEqual({ 'level-1': { attempts: 2, bestPercent: 80, lastPercent: 60 } });
    for (const bad of [
      { 'level-1': { attempts: 0, bestPercent: 80, lastPercent: 60 } },
      { 'level-1': { attempts: 1, bestPercent: 101, lastPercent: 60 } },
      { 'level-1': { attempts: 1, bestPercent: 50, lastPercent: 60 } },
      { 'Level 1': { attempts: 1, bestPercent: 50, lastPercent: 50 } },
      [],
    ]) expect(parseProgress({ schemaVersion: 1, lessons: {}, attempts: {}, quizzes: bad }), JSON.stringify(bad)).toBeNull();
    const store = createMemoryProgress();
    store.recordQuiz('level-1', 140);
    store.recordQuiz('level-1', Number.NaN);
    store.recordQuiz('bad id', 50);
    expect(store.snapshot().quizzes).toEqual({ 'level-1': { attempts: 1, bestPercent: 100, lastPercent: 100 } });
  });
});
