// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHIPPED_ACADEMY } from '../../content/content';
import { recommendNext, skillLabel, skillSummaries } from '../../content/learning';
import { createMemoryProgress, createProgressStore } from '../../content/progress';
import { memoryBackend } from '../../storage/backend';
import { CheckQuestion } from '../academy/CheckQuestion';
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
    render(<CheckQuestion question={q} store={store} />);
    const check = screen.getByRole('button', { name: 'Check answer' });
    expect(check).toBeDisabled();
    await userEvent.click(screen.getByLabelText('30 ticks'));
    await userEvent.click(check);
    expect(screen.getByRole('status')).toHaveTextContent('Not quite.');
    await userEvent.click(screen.getByLabelText('35 ticks'));
    await userEvent.click(check);
    expect(screen.getByRole('status')).toHaveTextContent(`Correct.${q.explanation}`);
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
    expect(screen.getByText(/does not allow saving/)).toBeInTheDocument();
  });
});
