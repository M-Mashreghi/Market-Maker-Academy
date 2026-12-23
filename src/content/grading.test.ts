import { describe, expect, it } from 'vitest';
import q001 from '../../content/questions/question-Q001.json';
import q026 from '../../content/questions/question-Q026.json';
import q027 from '../../content/questions/question-Q027.json';
import q028 from '../../content/questions/question-Q028.json';
import q029 from '../../content/questions/question-Q029.json';
import { SHIPPED_ACADEMY } from './content';
import { choiceScore, gradeResponse, parseNumericAnswer, parseTypedNumber, publicQuestion, type QuestionResponse } from './grading';
import { validateQuestion, type Question } from './schema';
import gradingSource from './grading.ts?raw';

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
    expect(attempt).toEqual({ questionId: 'Q026', questionVersion: 1, type: 'numeric', response: { kind: 'numeric', value: 0.4 }, correct: true, score: 1, hintsShown: 2 });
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
    expect(text).not.toMatch(/correctIds|"answer"|"expect"|"explanation"|"tolerance"|"value"|minPriceTicks|maxPriceTicks|minQuantity/);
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

describe('deterministic grading (TASK-5.2)', () => {
  const numeric = (answer: { value: number; tolerance: number; relativeTolerance?: number; unit: string }) => valid({ ...clone(q026), answer });
  const score = (q: Question, value: number) => gradeResponse(q, { kind: 'numeric', value }).attempt;

  it('numeric boundaries: absolute tolerance is inclusive on both sides, and zero tolerance means exact', () => {
    const q = numeric({ value: 2.5, tolerance: 0.25, unit: 'ticks' });
    for (const v of [2.25, 2.5, 2.75]) expect(score(q, v).correct, String(v)).toBe(true);
    for (const v of [2.2499, 2.7501, -2.5]) expect(score(q, v).correct, String(v)).toBe(false);
    const exact = numeric({ value: 2, tolerance: 0, unit: 'units' });
    expect(score(exact, 2).correct).toBe(true);
    expect(score(exact, 2.000001).correct).toBe(false);
    expect(score(numeric({ value: 0.3, tolerance: 0, unit: 'ticks' }), 0.1 + 0.2).correct).toBe(true);
  });

  it('relative tolerance scales with the answer, and the wider of the two tolerances wins', () => {
    const q = numeric({ value: 10_000, tolerance: 0, relativeTolerance: 0.01, unit: 'ticks' });
    expect(score(q, 10_100).correct).toBe(true);
    expect(score(q, 9_900).correct).toBe(true);
    expect(score(q, 10_101).correct).toBe(false);
    const both = numeric({ value: 10, tolerance: 1, relativeTolerance: 0.01, unit: 'ticks' });
    expect(score(both, 11).correct).toBe(true);
    expect(score(both, 11.01).correct).toBe(false);
    expect(problems({ ...clone(q026), answer: { value: 1, tolerance: 0, relativeTolerance: 0.6, unit: 'ticks' } })).toEqual(['$.answer.relativeTolerance: expected a fraction above 0 and at most 0.5']);
    expect(problems({ ...clone(q026), answer: { value: 1, tolerance: 0, unit: 'Ticks!' } })).toHaveLength(1);
  });

  it('NaN, infinity and out-of-range numbers are wrong, never errors', () => {
    const q = valid(q026);
    for (const v of [Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 2e12]) {
      const { attempt, feedback } = gradeResponse(q, { kind: 'numeric', value: v });
      expect(attempt.correct).toBe(false);
      expect(attempt.score).toBe(0);
      expect(feedback).toEqual(['That is not a usable number.']);
    }
  });

  it('numeric feedback says high or low, and flags a sign or factor-of-ten slip', () => {
    const q = valid(q026);
    expect(gradeResponse(q, { kind: 'numeric', value: 0.4 }).feedback).toEqual(['0.4 ticks is within the accepted range.']);
    expect(gradeResponse(q, { kind: 'numeric', value: 0.6 }).feedback).toEqual(['0.6 ticks is too high.']);
    expect(gradeResponse(q, { kind: 'numeric', value: -0.4 }).feedback).toEqual(['-0.4 ticks is too low.', 'Check the sign: is this a gain or a loss?']);
    expect(gradeResponse(q, { kind: 'numeric', value: 4 }).feedback).toEqual(['4 ticks is too high.', 'It is off by about a factor of ten or more: check the units and the decimal point.']);
  });

  it('typed answers keep units and formats strict instead of guessing', () => {
    expect(parseNumericAnswer('0.4', 'ticks')).toEqual({ ok: true, value: 0.4 });
    expect(parseNumericAnswer(' 0.4 ticks ', 'ticks')).toEqual({ ok: true, value: 0.4 });
    expect(parseNumericAnswer('1 Tick', 'ticks')).toEqual({ ok: true, value: 1 });
    expect(parseNumericAnswer('12,500 units', 'units')).toEqual({ ok: true, value: 12_500 });
    expect(parseNumericAnswer('0.4 cents', 'ticks')).toEqual({ ok: false, reason: 'wrong_unit' });
    expect(parseNumericAnswer('', 'ticks')).toEqual({ ok: false, reason: 'empty' });
    for (const bad of ['four', '1e3 ticks', 'Infinity', 'NaN', '2+2', '1 000', '1,2', '1234,567', '(5)', '0x10']) expect(parseNumericAnswer(bad, 'ticks'), bad).toEqual({ ok: false, reason: 'not_a_number' });
    expect(parseTypedNumber('1000000000001')).toBeNull();
    expect(parseTypedNumber('1,000,000')).toBe(1_000_000);
  });

  it('partial credit: right options earn, wrong options cost, floored at zero; only a full answer is correct', () => {
    const ids = ['A', 'B', 'C', 'D'];
    expect(choiceScore(['A', 'B'], ids, ['A', 'B'])).toBe(1);
    expect(choiceScore(['A', 'B'], ids, ['A'])).toBe(0.5);
    expect(choiceScore(['A', 'B'], ids, ['A', 'B', 'C'])).toBe(0.5);
    expect(choiceScore(['A', 'B'], ids, ['A', 'C'])).toBe(0);
    expect(choiceScore(['A', 'B'], ids, ['A', 'B', 'C', 'D'])).toBe(0);
    expect(choiceScore(['A', 'B'], ids, ['C', 'D'])).toBe(0);
    expect(choiceScore(['A', 'B'], ids, [])).toBe(0);
    expect(choiceScore(['A', 'B'], ids, ['A', 'A'])).toBe(0);
    expect(choiceScore(['A', 'B'], ids, ['A', 'Z'])).toBe(0);
    const half = gradeResponse(valid(q027), { kind: 'choice', optionIds: ['A'] });
    expect(half.attempt).toMatchObject({ correct: false, score: 0.5 });
    expect(half.feedback).toEqual(['You missed 1 right answer.', 'Partial credit: 50%.']);
  });

  it.each(shipped.filter((q) => 'options' in q).map((q) => [q.id, q]))('%s: choosing each option alone gives accurate feedback for every option', (_id, q) => {
    if (!('options' in q)) return;
    for (const option of q.options) {
      const r = gradeResponse(q, { kind: 'choice', optionIds: [option.id] });
      const isAnswer = q.correctIds.includes(option.id);
      expect(r.attempt.correct).toBe(isAnswer && q.correctIds.length === 1);
      expect(r.options.map((o) => o.optionId)).toEqual(q.options.map((o) => o.id));
      for (const o of r.options) {
        expect(o.chosen).toBe(o.optionId === option.id);
        expect(o.isAnswer).toBe(q.correctIds.includes(o.optionId));
      }
      if (q.type === 'single_select') expect(r.feedback).toEqual([isAnswer ? 'You chose the right answer.' : 'That option is not the answer.']);
      else expect(r.feedback.at(-1)).toBe(`Partial credit: ${Math.round(r.attempt.score * 100)}%.`);
    }
  });

  it('grading has no eval and no dynamic code', () => {
    expect(gradingSource).toContain('export function gradeResponse');
    expect(gradingSource).not.toMatch(/\beval\s*\(|new Function|\bFunction\s*\(/);
  });

  it('order feedback names exactly what is wrong', () => {
    const q = valid(q028);
    const fb = (order: Extract<QuestionResponse, { kind: 'order' }>['order']) => gradeResponse(q, { kind: 'order', order }).feedback;
    expect(fb({ kind: 'place_limit', side: 'buy', priceTicks: 10_000, quantity: 3 })).toEqual(['This order does what the question asks.']);
    expect(fb({ kind: 'place_limit', side: 'buy', priceTicks: 10_002, quantity: 3 })).toEqual(['The limit price is too high.']);
    expect(fb({ kind: 'place_limit', side: 'buy', priceTicks: 9_998, quantity: 3 })).toEqual(['The limit price is too low.']);
    expect(fb({ kind: 'place_limit', side: 'sell', priceTicks: 10_000, quantity: 5 })).toEqual(['The side is wrong: this needs a buy order.', 'The quantity is too large.']);
    expect(fb({ kind: 'place_market', side: 'buy', quantity: 3 })).toEqual(['A market order trades at once; this needs a limit order.']);
  });

});
