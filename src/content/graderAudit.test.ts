/**
 * Grader adversarial audit (TASK-5.7.3, 5.7.4): duplicate and ambiguous
 * options, hostile choice lists, numeric tolerance edges and invalid typed
 * entries, run against the shipped questions.
 */
import { describe, expect, it } from 'vitest';
import { SHIPPED_ACADEMY } from './content';
import { allowedError, choiceScore, gradeResponse, MAX_INPUT_LENGTH, MAX_TYPED, parseNumericAnswer, parseTypedNumber, publicQuestion, type QuestionResponse } from './grading';
import { optionKey, validateQuestion, type Question } from './schema';
import q001 from '../../content/questions/question-Q001.json';

if (!SHIPPED_ACADEMY.ok) throw new Error(SHIPPED_ACADEMY.problems.join('\n'));
const all = [...SHIPPED_ACADEMY.value.questions.values()];
const score = (x: Question, r: QuestionResponse | null) => gradeResponse(x, r).attempt.score;

describe('choice questions (TASK-5.7.3)', () => {
  it('no shipped question has two options that read the same after case, spacing and punctuation are ignored', () => {
    for (const x of all) {
      if (!('options' in x)) continue;
      const keys = x.options.map((o) => optionKey(o.text));
      expect(new Set(keys).size, x.id).toBe(keys.length);
    }
  });

  it('the schema refuses near-duplicate option texts but keeps signs apart', () => {
    const copy = structuredClone(q001) as { options: { id: string; text: string }[] };
    const [a, b] = copy.options;
    if (a === undefined || b === undefined) throw new Error('options');
    b.text = `  ${a.text.toUpperCase()}!`;
    const r = validateQuestion(copy);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problems.join('\n')).toMatch(/option texts/);
    expect(optionKey('-8 ticks')).not.toBe(optionKey('+8 ticks'));
    expect(optionKey('0.5 units')).not.toBe(optionKey('5 units'));
  });

  it('every single-select question has exactly one key and every multi-select at least one wrong option', () => {
    for (const x of all) {
      if (x.type === 'single_select') expect(x.correctIds, x.id).toHaveLength(1);
      if (x.type === 'multi_select') expect(x.correctIds.length, x.id).toBeLessThan(x.options.length);
    }
  });

  it('only the key scores on a single-select question; every other option and every hostile list scores 0', () => {
    for (const x of all) {
      if (x.type !== 'single_select') continue;
      const ids = x.options.map((o) => o.id);
      for (const id of ids) expect(score(x, { kind: 'choice', optionIds: [id] }), `${x.id} ${id}`).toBe(x.correctIds.includes(id) ? 1 : 0);
      expect(score(x, { kind: 'choice', optionIds: ids }), x.id).toBe(0);
      expect(score(x, { kind: 'choice', optionIds: [] }), x.id).toBe(0);
      expect(score(x, { kind: 'choice', optionIds: [...x.correctIds, ...x.correctIds] }), x.id).toBe(0);
      expect(score(x, { kind: 'choice', optionIds: ['Z'] }), x.id).toBe(0);
      expect(score(x, null), x.id).toBe(0);
    }
  });

  it('choosing everything on a multi-select question never earns full credit, and partial credit stays in [0, 1)', () => {
    for (const x of all) {
      if (x.type !== 'multi_select') continue;
      const ids = x.options.map((o) => o.id);
      expect(score(x, { kind: 'choice', optionIds: ids }), x.id).toBeLessThan(1);
      expect(score(x, { kind: 'choice', optionIds: [...x.correctIds] }), x.id).toBe(1);
      for (const id of ids) {
        const s = score(x, { kind: 'choice', optionIds: [id] });
        expect(s, `${x.id} ${id}`).toBeGreaterThanOrEqual(0);
        expect(s, `${x.id} ${id}`).toBeLessThan(1);
      }
    }
    expect(choiceScore(['A'], ['A', 'B'], Array.from({ length: 10_000 }, () => 'A'))).toBe(0);
  });

  it('a response of the wrong kind scores 0 and does not throw', () => {
    for (const x of all) {
      const wrong: QuestionResponse = x.type === 'numeric' ? { kind: 'choice', optionIds: ['A'] } : { kind: 'numeric', value: 1 };
      expect(score(x, wrong), x.id).toBe(0);
    }
  });

  it('the public question never carries the key, the explanation or the tolerance', () => {
    for (const x of all) {
      const text = JSON.stringify(publicQuestion(x));
      expect(text, x.id).not.toMatch(/"correctIds"|"answer"|"expect"|"explanation"|"tolerance"|"isAnswer"/);
    }
  });
});

describe('numeric questions (TASK-5.7.4)', () => {
  const numeric = all.filter((x): x is Extract<Question, { type: 'numeric' }> => x.type === 'numeric');

  it('accepts the key and both tolerance edges and refuses just outside them', () => {
    expect(numeric.length).toBeGreaterThan(5);
    for (const x of numeric) {
      const { value, tolerance } = x.answer;
      expect(score(x, { kind: 'numeric', value }), x.id).toBe(1);
      expect(score(x, { kind: 'numeric', value: value + tolerance }), x.id).toBe(1);
      expect(score(x, { kind: 'numeric', value: value - tolerance }), x.id).toBe(1);
      const step = Math.max(tolerance * 0.01, 1e-6);
      expect(score(x, { kind: 'numeric', value: value + allowedError(x.answer) + step }), x.id).toBe(0);
      expect(score(x, { kind: 'numeric', value: value - allowedError(x.answer) - step }), x.id).toBe(0);
    }
  });

  it('refuses non-finite and out-of-range numbers without throwing', () => {
    for (const x of numeric) {
      for (const value of [Number.NaN, Infinity, -Infinity, MAX_TYPED * 10, -MAX_TYPED * 10]) expect(score(x, { kind: 'numeric', value }), `${x.id} ${value}`).toBe(0);
    }
  });

  it('typed entries: units, separators and signs are read; junk, several numbers and huge inputs are refused', () => {
    expect(parseNumericAnswer('12', 'ticks')).toEqual({ ok: true, value: 12 });
    expect(parseNumericAnswer(' -0.5 ticks ', 'ticks')).toEqual({ ok: true, value: -0.5 });
    expect(parseNumericAnswer('10,003', 'ticks')).toEqual({ ok: true, value: 10_003 });
    expect(parseNumericAnswer('1 tick', 'ticks')).toEqual({ ok: true, value: 1 });
    expect(parseNumericAnswer('', 'ticks')).toEqual({ ok: false, reason: 'empty' });
    expect(parseNumericAnswer('   ', 'ticks')).toEqual({ ok: false, reason: 'empty' });
    for (const bad of ['twelve', '1e3', '0x10', '12 13', '1..2', '--1', 'NaN', 'Infinity', '1/2', '12%', '<b>1</b>']) {
      expect(parseNumericAnswer(bad, 'ticks').ok, bad).toBe(false);
    }
    expect(parseNumericAnswer('12 dollars', 'ticks').ok).toBe(false);
    expect(parseNumericAnswer('9'.repeat(MAX_INPUT_LENGTH + 1), 'ticks')).toEqual({ ok: false, reason: 'not_a_number' });
    expect(parseNumericAnswer(`${' '.repeat(100_000)}1`, 'ticks').ok).toBe(false);
    expect(parseTypedNumber('9'.repeat(MAX_INPUT_LENGTH + 1))).toBeNull();
    expect(parseTypedNumber('9'.repeat(20))).toBeNull();
  });
});
