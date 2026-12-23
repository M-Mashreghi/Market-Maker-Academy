import { describe, expect, it } from 'vitest';
import q001 from '../../content/questions/question-Q001.json';
import q026 from '../../content/questions/question-Q026.json';
import q027 from '../../content/questions/question-Q027.json';
import q028 from '../../content/questions/question-Q028.json';
import q029 from '../../content/questions/question-Q029.json';
import { SHIPPED_ACADEMY } from './content';
import { gradeResponse, parseTypedNumber, publicQuestion, type QuestionResponse } from './grading';
import { validateQuestion, type Question } from './schema';

const clone = <T>(v: T): T => structuredClone(v);
const problems = (raw: unknown) => {
  const r = validateQuestion(raw);
  return r.ok ? [] : r.problems;
};
const valid = (raw: unknown): Question => {
  const r = validateQuestion(raw);
  if (!r.ok) throw new Error(r.problems.join('\n'));
  return r.value;
};
if (!SHIPPED_ACADEMY.ok) throw new Error(SHIPPED_ACADEMY.problems.join('\n'));
const shipped = [...SHIPPED_ACADEMY.value.questions.values()];

describe('question schema v2 (TASK-5.1.1, 5.1.2, 5.1.4)', () => {
  it('ships all four types, each with a version, difficulty and source lesson; hints default to none', () => {
    expect(new Set(shipped.map((q) => q.type))).toEqual(new Set(['single_select', 'multi_select', 'numeric', 'action']));
    for (const q of shipped) {
      expect(q.version, q.id).toBeGreaterThanOrEqual(1);
      expect(['beginner', 'intermediate', 'advanced']).toContain(q.difficulty);
      expect(q.lessonId).toMatch(/^L[0-9]{2}$/);
    }
    expect(valid(q001).hints).toEqual([]);
    expect(valid(q026).hints).toHaveLength(2);
  });

  it('rejects malformed choices', () => {
    const dupIds = clone(q027);
    dupIds.options[1] = { ...dupIds.options[1], id: 'A' } as (typeof dupIds.options)[number];
    expect(problems(dupIds)).toContain('$.options: duplicate option ids');
    const dupText = clone(q027);
    (dupText.options[1] as { text: string }).text = ` ${dupText.options[0]?.text.toUpperCase()}`;
    expect(problems(dupText).some((p) => p.startsWith('$.options: duplicate option texts'))).toBe(true);
    expect(problems({ ...clone(q001), correctIds: ['Z'] })).toEqual(['$.correctIds[0]: "Z" is not an option id']);
    expect(problems({ ...clone(q001), correctIds: ['A', 'B'] })).toEqual(['$.correctIds: single_select needs exactly 1 correct id']);
    expect(problems({ ...clone(q027), correctIds: ['A', 'B', 'C', 'D'] })).toEqual(['$.correctIds: multi_select needs at least one wrong option']);
    expect(problems({ ...clone(q001), options: [{ id: 'A', text: 'Only one' }] })).toEqual(['$.options: expected 2 to 6 items, found 1']);
  });

  it('rejects missing answer keys and keys of another type', () => {
    const noKey: Record<string, unknown> = clone(q026);
    delete noKey.answer;
    expect(problems(noKey)).toContain('$: missing required property "answer"');
    expect(problems({ ...clone(q026), correctIds: ['A'] })).toContain('$: unexpected property "correctIds"');
    const noCorrect: Record<string, unknown> = clone(q001);
    delete noCorrect.correctIds;
    expect(problems(noCorrect)).toContain('$: missing required property "correctIds"');
    expect(problems({ ...clone(q026), answer: { value: 0.4, tolerance: -1, unit: 'ticks' } })).toEqual(['$.answer.tolerance: expected a number from 0 to 1000000']);
    expect(problems({ ...clone(q026), answer: { value: Number.NaN, tolerance: 0, unit: 'ticks' } })).toEqual(['$.answer.value: expected a finite number']);
  });

  it('rejects order questions that are impossible to answer or have a crossed book', () => {
    const crossed = clone(q028);
    crossed.action.book.bids[0] = { priceTicks: 10_002, quantity: 5 };
    expect(problems(crossed)).toEqual(['$.action.book: the best bid must be below the best ask']);
    const unordered = clone(q028);
    unordered.action.book.asks[1] = { priceTicks: 10_001, quantity: 6 };
    expect(problems(unordered)).toEqual(['$.action.book.asks[1]: asks must rise strictly from best to worst']);
    expect(problems({ ...clone(q028), action: { ...q028.action, expect: { ...q028.action.expect, minPriceTicks: 10_005 } } })).toEqual(['$.action.expect: minPriceTicks is above maxPriceTicks: no answer can be correct']);
    expect(problems({ ...clone(q028), action: { ...q028.action, expect: { ...q028.action.expect, minQuantity: 4 } } })).toEqual(['$.action.expect: minQuantity is above maxQuantity: no answer can be correct']);
    const noRange: Record<string, unknown> = { ...q028.action.expect };
    delete noRange.minPriceTicks;
    delete noRange.maxPriceTicks;
    expect(problems({ ...clone(q028), action: { ...q028.action, expect: noRange } })).toEqual(['$.action.expect: a limit order answer needs minPriceTicks and maxPriceTicks']);
    expect(problems({ ...clone(q028), action: { ...q028.action, expect: { ...q028.action.expect, kind: 'place_market' } } })).toEqual(['$.action.expect: a market order answer has no price range']);
  });
});

describe('grading (TASK-5.1.3)', () => {
  const choice = (...optionIds: string[]): QuestionResponse => ({ kind: 'choice', optionIds });

  it('grades every type, and a response of the wrong kind is never correct', () => {
    expect(gradeResponse(valid(q001), choice('B')).attempt.correct).toBe(true);
    expect(gradeResponse(valid(q001), choice('A')).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q027), choice('B', 'A')).attempt.correct).toBe(true);
    expect(gradeResponse(valid(q027), choice('A')).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q027), choice('A', 'B', 'C')).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q027), choice('A', 'A', 'B')).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q026), { kind: 'numeric', value: 0.4 }).attempt.correct).toBe(true);
    expect(gradeResponse(valid(q026), { kind: 'numeric', value: 0.45 }).attempt.correct).toBe(true);
    expect(gradeResponse(valid(q026), { kind: 'numeric', value: 0.46 }).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q029), { kind: 'numeric', value: 2 }).attempt.correct).toBe(true);
    expect(gradeResponse(valid(q029), { kind: 'numeric', value: 3 }).attempt.correct).toBe(false);
    const order = (kind: 'place_limit' | 'place_market', side: 'buy' | 'sell', quantity: number, priceTicks?: number): QuestionResponse => ({ kind: 'order', order: priceTicks === undefined ? { kind, side, quantity } : { kind, side, quantity, priceTicks } });
    expect(gradeResponse(valid(q028), order('place_limit', 'buy', 3, 9_999)).attempt.correct).toBe(true);
    expect(gradeResponse(valid(q028), order('place_limit', 'buy', 3, 10_001)).attempt.correct).toBe(true);
    expect(gradeResponse(valid(q028), order('place_limit', 'buy', 3, 10_002)).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q028), order('place_limit', 'buy', 3, 9_998)).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q028), order('place_limit', 'sell', 3, 10_000)).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q028), order('place_market', 'buy', 3)).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q028), order('place_limit', 'buy', 2, 10_000)).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q001), { kind: 'numeric', value: 1 }).attempt.correct).toBe(false);
    expect(gradeResponse(valid(q026), choice('A')).attempt.correct).toBe(false);
  });

  it('returns a frozen attempt snapshot naming the question version, detached from the response object', () => {
    const response = { kind: 'numeric' as const, value: 0.4 };
    const { attempt, explanation } = gradeResponse(valid(q026), response, 5);
    expect(attempt).toEqual({ questionId: 'Q026', questionVersion: 1, type: 'numeric', response: { kind: 'numeric', value: 0.4 }, correct: true, hintsShown: 2 });
    expect(Object.isFrozen(attempt)).toBe(true);
    expect(Object.isFrozen(attempt.response)).toBe(true);
    expect(() => {
      (attempt as { correct: boolean }).correct = false;
    }).toThrow();
    response.value = 99;
    expect(attempt.response).toEqual({ kind: 'numeric', value: 0.4 });
    expect(explanation).toBe(q026.explanation);
    expect(gradeResponse(valid({ ...clone(q026), version: 2 }), response).attempt.questionVersion).toBe(2);
  });
});

describe('answer keys stay out of the rendering path (TASK-5.1)', () => {
  it.each(shipped.map((q) => [q.id, q]))('%s: the public question has no key, explanation or expected order', (_id, q) => {
    const pub = publicQuestion(q);
    const text = JSON.stringify(pub);
    expect(text).not.toMatch(/correctIds|"answer"|"expect"|explanation|"tolerance"|"value"|minPriceTicks|maxPriceTicks|minQuantity/);
    expect(text).not.toContain(q.explanation);
    for (const h of q.hints) expect(text).not.toContain(h);
    expect(pub.hintCount).toBe(q.hints.length);
    expect(Object.isFrozen(pub)).toBe(true);
  });
});

describe('typed numbers', () => {
  it('accept plain decimals and thousands separators, and refuse anything else', () => {
    expect(parseTypedNumber(' 0.4 ')).toBe(0.4);
    expect(parseTypedNumber('-2')).toBe(-2);
    expect(parseTypedNumber('.5')).toBe(0.5);
    expect(parseTypedNumber('10,000')).toBe(10_000);
    for (const bad of ['', 'abc', '1e3', '1.2.3', '0x10', '--1', 'Infinity', '1,2']) expect(parseTypedNumber(bad), bad).toBeNull();
  });
});
