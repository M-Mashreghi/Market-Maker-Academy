// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHIPPED_ACADEMY } from '../../content/content';
import { recommendNext, skillLabel, skillSummaries } from '../../content/learning';
import { createMemoryProgress, createProgressStore } from '../../content/progress';
import { memoryBackend } from '../../storage/backend';
import { CheckQuestion, channelFor } from '../academy/CheckQuestion';
import { ProgressScreen } from './ProgressScreen';

afterEach(cleanup);
if (!SHIPPED_ACADEMY.ok) throw new Error('content');
const academy = SHIPPED_ACADEMY.value;
const readAll = (store: ReturnType<typeof createMemoryProgress>, id: string) => {
  store.markSeen(id, 0, 1);
};

describe('next lesson', () => {
  it('starts at L01, continues a started lesson, then follows prerequisites', async () => {
    const store = createMemoryProgress();
    await store.ready;
    expect(recommendNext(academy, store)).toMatchObject({ reason: 'start', lesson: { id: 'L01' } });
    store.markSeen('L03', 0, 6);
    expect(recommendNext(academy, store)).toMatchObject({ reason: 'continue', lesson: { id: 'L03' } });
    for (const id of ['L01', 'L02', 'L03']) readAll(store, id);
    expect(recommendNext(academy, store)).toMatchObject({ reason: 'next', lesson: { id: 'L04' } });
    for (const l of academy.lessons) readAll(store, l.id);
    expect(recommendNext(academy, store)).toBeNull();
  });

  it('skips a lesson whose prerequisites are unread when another is ready', async () => {
    const store = createMemoryProgress();
    for (const id of ['L01', 'L04']) readAll(store, id);
    // L02 needs L01 (read): it comes before L05 (needs L04) in course order.
    expect(recommendNext(academy, store)?.lesson.id).toBe('L02');
  });
});

describe('skills', () => {
  it('counts lessons read and questions answered per skill tag', () => {
    const store = createMemoryProgress();
    readAll(store, 'L01');
    store.recordAttempt('Q001', true);
    store.recordAttempt('Q002', false);
    const spread = skillSummaries(academy, store).find((s) => s.tag === 'spread');
    const spreadLessons = academy.lessons.filter((l) => l.skillTags.includes('spread'));
    expect(spread).toEqual({
      tag: 'spread',
      lessonsRead: 1,
      lessons: spreadLessons.length,
      questionsCorrect: 1,
      questionsTried: 2,
      questions: spreadLessons.flatMap((l) => l.checkQuestionIds).length,
    });
    expect(skillLabel('order-book')).toBe('Order book');
  });
});

describe('check question', () => {
  it('records each answer and explains it', async () => {
    const store = createMemoryProgress();
    const q = academy.questions.get('Q004');
    if (q === undefined) throw new Error('Q004');
    render(<CheckQuestion channel={channelFor(q)} store={store} />);
    const check = screen.getByRole('button', { name: 'Check answer' });
    expect(check).toBeDisabled();
    await userEvent.click(screen.getByLabelText('30 ticks'));
    await userEvent.click(check);
    expect(screen.getByRole('status')).toHaveTextContent('Not quite.');
    await userEvent.click(screen.getByLabelText('35 ticks'));
    await userEvent.click(check);
    expect(screen.getByRole('status')).toHaveTextContent('Correct. You chose the right answer.');
    expect(screen.getByRole('status')).toHaveTextContent(q.explanation);
    expect(store.attemptsOf('Q004')).toEqual({ attempts: 2, correct: 1, lastCorrect: true });
    expect(screen.getByText('Tried 2 times, correct 1.')).toBeInTheDocument();
  });
});

describe('my progress screen', () => {
  it('shows saved state, skills and the next lesson; exports the record; reset asks first and deletes', async () => {
    const backend = memoryBackend();
    const store = createProgressStore({ backend: { ...backend, kind: 'indexeddb' } });
    await store.ready;
    readAll(store, 'L01');
    store.recordAttempt('Q001', true);
    const save = vi.fn();
    render(<ProgressScreen academy={academy} store={store} save={save} />);
    expect(screen.getByText(/saved in this browser \(IndexedDB\)/)).toBeInTheDocument();
    expect(screen.getByText(`1 of ${academy.lessons.length} lessons read.`, { exact: false })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Spread and Trade Direction' })).toHaveAttribute('href', '#/learn/L02');
    const row = screen.getByRole('rowheader', { name: 'Spread' }).closest('tr') as HTMLElement;
    expect(within(row).getAllByRole('cell')[1]).toHaveTextContent(/^1 of \d+$/);
    await userEvent.click(screen.getByRole('button', { name: 'Export progress (JSON)' }));
    expect(save).toHaveBeenCalledWith(store);
    await userEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(store.get('L01')).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Reset progress' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('This cannot be undone.');
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete my progress' }));
    expect(await screen.findByText('Your learning progress was deleted from this browser.')).toBeInTheDocument();
    expect(store.get('L01')).toBeNull();
    expect(await backend.get('progress')).toBeUndefined();
    expect(screen.getByText(`0 of ${academy.lessons.length} lessons read.`, { exact: false })).toBeInTheDocument();
  });

  it('warns when progress cannot be saved', async () => {
    const store = createMemoryProgress();
    await store.ready;
    render(<ProgressScreen academy={academy} store={store} />);
    expect(screen.getByText(/your progress lasts only until this tab closes/)).toBeInTheDocument();
  });
});

describe('check questions of every type (TASK-5.1)', () => {
  const channel = (id: string) => {
    const q = academy.questions.get(id);
    if (q === undefined) throw new Error(id);
    return channelFor(q);
  };

  it('never hands the answer key to the view', () => {
    const c = channel('Q028');
    expect(JSON.stringify(c.question)).not.toMatch(/expect|explanation/);
    expect(Object.keys(c)).toEqual(['question', 'grade', 'hint']);
  });

  it('grades a typed number, refuses text that is not a number, and shows hints one at a time', async () => {
    const store = createMemoryProgress();
    render(<CheckQuestion channel={channel('Q026')} store={store} />);
    const input = screen.getByLabelText('Your answer (ticks)');
    await userEvent.type(input, 'abc');
    expect(screen.getByText('Enter a number, such as 12 or 0.5.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check answer' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Show a hint' }));
    expect(screen.getByRole('list', { name: 'Hints' })).toHaveTextContent('Multiply each outcome by its probability');
    await userEvent.click(screen.getByRole('button', { name: 'Show another hint' }));
    expect(screen.queryByRole('button', { name: /hint/ })).toBeNull();
    await userEvent.clear(input);
    await userEvent.type(input, '0.4 cents');
    expect(screen.getByText('Give the answer in the unit asked for.')).toBeInTheDocument();
    await userEvent.clear(input);
    await userEvent.type(input, '0.4 ticks');
    await userEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByRole('status')).toHaveTextContent('Correct.');
    expect(store.attemptsOf('Q026')).toEqual({ attempts: 1, correct: 1, lastCorrect: true });
  });

  it('grades an order placed against a shown book', async () => {
    const store = createMemoryProgress();
    render(<CheckQuestion channel={channel('Q028')} store={store} />);
    expect(screen.getByRole('table', { name: 'The order book for this question' })).toHaveTextContent('9998');
    await userEvent.type(screen.getByLabelText('Limit price (ticks)'), '10002');
    await userEvent.type(screen.getByLabelText('Quantity (units)'), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByRole('status')).toHaveTextContent('Not quite.');
    await userEvent.clear(screen.getByLabelText('Limit price (ticks)'));
    await userEvent.type(screen.getByLabelText('Limit price (ticks)'), '10000');
    await userEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByRole('status')).toHaveTextContent('Correct.');
    await userEvent.selectOptions(screen.getByLabelText('Order type'), 'place_market');
    expect(screen.queryByLabelText('Limit price (ticks)')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByRole('status')).toHaveTextContent('Not quite.');
    expect(store.attemptsOf('Q028')).toEqual({ attempts: 3, correct: 1, lastCorrect: false });
  });

  it('asks for every answer that applies on a multi-select question', async () => {
    const store = createMemoryProgress();
    render(<CheckQuestion channel={channel('Q027')} store={store} />);
    expect(screen.getByText('Choose every answer that applies.')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/The price usually moves against you/));
    await userEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByRole('status')).toHaveTextContent('Partly right. You missed 1 right answer. Partial credit: 50%.');
    const each = screen.getByRole('list', { name: 'Each option' });
    expect(each).toHaveTextContent('Your buys tend to happen just before the price falls. You did not choose it, but it is right.');
    expect(each).toHaveTextContent('You get fewer fills when the market is quiet. Not chosen, and not right.');
    expect(store.attemptsOf('Q027')).toEqual({ attempts: 1, correct: 0, lastCorrect: false });
    await userEvent.click(screen.getByLabelText(/Your buys tend to happen/));
    await userEvent.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(screen.getByRole('status')).toHaveTextContent('Correct. You chose all 2 right answers and nothing else.');
  });
});

describe('mastery on my progress (TASK-5.5)', () => {
  it('separates not attempted, not enough evidence and low scores, and links lessons to review', () => {
    const store = createMemoryProgress();
    store.recordAttempt('Q003', true);
    for (const q of ['Q012', 'Q013']) store.recordAttempt(q, false);
    store.recordAttempt('Q011', true);
    render(<ProgressScreen academy={academy} store={store} save={() => undefined} />);
    const row = (name: string) => screen.getByRole('rowheader', { name }).closest('tr') as HTMLElement;
    expect(row('Order book')).toHaveTextContent('Needs review: 43% from 4 of 12 items');
    expect(row('Liquidity')).toHaveTextContent('Not enough evidence yet (1 of 3 items tried)');
    expect(row('Research')).toHaveTextContent('Not attempted yet (0 of 8 items)');
    const review = screen.getByRole('region', { name: 'Review next' });
    expect(within(review).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['#/learn/L11', '#/learn/L12']);
  });

  it('says plainly when there is nothing to review yet', () => {
    render(<ProgressScreen academy={academy} store={createMemoryProgress()} save={() => undefined} />);
    expect(screen.getByRole('region', { name: 'Review next' })).toHaveTextContent('Nothing to review yet. Answer check questions or take a quiz to find your weaker skills.');
  });
});
