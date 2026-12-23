import { describe, expect, it } from 'vitest';
import { SHIPPED_ACADEMY } from './content';
import { masteryText, reviewSuggestions, skillMastery, statusFor, type Challenge } from './mastery';
import { createMemoryProgress, createProgressStore, parseProgress, type ProgressStore } from './progress';
import { memoryBackend } from '../storage/backend';

if (!SHIPPED_ACADEMY.ok) throw new Error(SHIPPED_ACADEMY.problems.join('\n'));
const academy = SHIPPED_ACADEMY.value;
const of = (store: ProgressStore, tag: string, challenges: readonly Challenge[] = []) => {
  const m = skillMastery(academy, store, challenges).find((x) => x.tag === tag);
  if (m === undefined) throw new Error(tag);
  return m;
};

describe('skill mastery (TASK-5.5)', () => {
  it('maps every question to the skills of its lesson, with difficulty weights', () => {
    const store = createMemoryProgress();
    const all = skillMastery(academy, store);
    const ob = all.find((m) => m.tag === 'order-book');
    expect(ob?.evidence.map((e) => [e.id, e.lessonId, e.weight])).toEqual([
      ['Q003', 'L03', 1],
      ['Q007', 'L03', 1],
      ['Q032', 'L03', 1],
      ['Q011', 'L10', 2],
      ['Q028', 'L10', 2],
      ['Q038', 'L10', 2],
      ['Q012', 'L11', 2],
      ['Q029', 'L11', 2],
      ['Q013', 'L12', 2],
      ['Q039', 'L12', 2],
      ['Q019', 'L18', 3],
      ['Q048', 'L18', 3],
    ]);
    for (const q of academy.questions.values()) expect(all.some((m) => m.evidence.some((e) => e.id === q.id)), q.id).toBe(true);
  });

  it('keeps "not attempted" apart from low performance', () => {
    const store = createMemoryProgress();
    expect(of(store, 'order-book')).toMatchObject({ status: 'not_attempted', score: null, attemptedItems: 0 });
    for (const q of ['Q011', 'Q012', 'Q013']) store.recordAttempt(q, false);
    expect(of(store, 'order-book')).toMatchObject({ status: 'needs_review', score: 0, attemptedItems: 3 });
    expect(masteryText(of(store, 'order-book'))).toBe('Needs review: 0% from 3 of 12 items');
    expect(masteryText(of(createMemoryProgress(), 'order-book'))).toBe('Not attempted yet (0 of 12 items)');
  });

  it('never masters a skill from a single easy item, or from too little weight', () => {
    const store = createMemoryProgress();
    store.recordAttempt('Q003', true);
    expect(of(store, 'order-book')).toMatchObject({ status: 'insufficient', score: 100, attemptedItems: 1 });
    store.recordAttempt('Q007', true);
    expect(of(store, 'order-book')).toMatchObject({ status: 'insufficient', score: 100, attemptedWeight: 2 });
    expect(masteryText(of(store, 'order-book'))).toBe('Not enough evidence yet (2 of 12 items tried)');
    store.recordAttempt('Q011', true);
    expect(of(store, 'order-book')).toMatchObject({ status: 'mastered', score: 100, attemptedWeight: 4 });
    expect(statusFor(100, 1, 3)).toBe('insufficient');
    expect(statusFor(100, 2, 3)).toBe('insufficient');
    expect(statusFor(80, 2, 4)).toBe('mastered');
    expect(statusFor(79, 2, 4)).toBe('developing');
    expect(statusFor(50, 2, 4)).toBe('developing');
    expect(statusFor(49, 2, 4)).toBe('needs_review');
  });

  it('weights harder items more, counts a later wrong answer as half, and uses the last exam score', () => {
    const store = createMemoryProgress();
    store.recordAttempt('Q003', true); // 1 x 1
    store.recordAttempt('Q019', false); // 3 x 0
    store.recordAttempt('Q011', true);
    store.recordAttempt('Q011', false); // 2 x 0.5
    expect(of(store, 'order-book')).toMatchObject({ score: Math.round((100 * (1 + 0 + 1)) / 6), status: 'needs_review' });
    const exams: Challenge[] = [{ id: 'decision-news', title: 'News exam', skillTags: ['news'] }];
    expect(of(store, 'news', exams).evidence.map((e) => e.kind)).toEqual(['question', 'question', 'question', 'challenge']);
    store.recordQuiz('decision-news', 90);
    store.recordQuiz('decision-news', 40);
    store.recordAttempt('Q017', true);
    // (3 x 1 + 3 x 0.4) / 6 = 70%
    expect(of(store, 'news', exams)).toMatchObject({ score: 70, status: 'developing', attemptedItems: 2 });
  });

  it('is reproducible from the stored record alone', async () => {
    const store = createMemoryProgress();
    for (const [q, ok] of [['Q003', true], ['Q011', false], ['Q019', true], ['Q014', false], ['Q015', true], ['Q015', false]] as const) store.recordAttempt(q, ok);
    store.recordQuiz('decision-inventory', 62);
    const exams: Challenge[] = [{ id: 'decision-inventory', title: 'Inventory exam', skillTags: ['inventory', 'risk'] }];
    const saved = parseProgress(JSON.parse(JSON.stringify(store.snapshot())));
    const backend = memoryBackend();
    await backend.set('progress', saved);
    const reopened = createProgressStore({ backend });
    await reopened.ready;
    expect(skillMastery(academy, reopened, exams)).toEqual(skillMastery(academy, store, exams));
  });

  it('suggests lessons from weak skills only, last-wrong questions first, each lesson once', () => {
    const store = createMemoryProgress();
    expect(reviewSuggestions(academy, skillMastery(academy, store))).toEqual([]);
    // One wrong answer is not enough evidence to call a skill weak.
    store.recordAttempt('Q012', false);
    expect(reviewSuggestions(academy, skillMastery(academy, store))).toEqual([]);
    store.recordAttempt('Q013', false);
    store.recordAttempt('Q011', true);
    const suggestions = reviewSuggestions(academy, skillMastery(academy, store));
    // Order book: (2 x 0 + 2 x 0 + 2 x 1) / 6 = 33%, weaker than order types at 50%, so it comes first.
    expect(suggestions.map((s) => [s.lesson.id, s.tag])).toEqual([
      ['L11', 'order-book'],
      ['L12', 'order-book'],
    ]);
    expect(suggestions[0]?.reason).toBe('Needs review in order book (33%), and your last answer to question Q012 here was not right.');
    for (const q of ['Q001', 'Q008', 'Q009', 'Q010', 'Q018']) store.recordAttempt(q, false);
    expect(reviewSuggestions(academy, skillMastery(academy, store)).length).toBe(3);
    expect(new Set(reviewSuggestions(academy, skillMastery(academy, store), 10).map((s) => s.lesson.id)).size).toBe(reviewSuggestions(academy, skillMastery(academy, store), 10).length);
  });
});
