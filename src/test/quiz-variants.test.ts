/**
 * Deterministic exam variant fixtures (TASK-5.6.3). Pinned question orders for
 * every quiz and variants 0 to 3; any change to the variant generator, the
 * PRNG or a quiz's questions shows up here. Regenerate deliberately with
 * `UPDATE_GOLDEN=1 npx vitest run src/test/quiz-variants.test.ts`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SHIPPED_ACADEMY } from '../content/content';
import { gradeResponse } from '../content/grading';
import { quizVariant, quizzesOf } from '../features/exams/quizzes';

const FILE = join(import.meta.dirname, 'quiz-variants.json');
if (!SHIPPED_ACADEMY.ok) throw new Error(SHIPPED_ACADEMY.problems.join('\n'));
const quizzes = quizzesOf(SHIPPED_ACADEMY.value);
const VARIANTS = [0, 1, 2, 3];
const orders = Object.fromEntries(quizzes.map((q) => [q.id, Object.fromEntries(VARIANTS.map((v) => [String(v), quizVariant(q, v).questions.map((x) => x.id)]))]));

describe('quiz variants (TASK-5.6.3)', () => {
  it('match the pinned fixtures', () => {
    if (process.env.UPDATE_GOLDEN === '1') writeFileSync(FILE, `${JSON.stringify(orders, null, 2)}\n`);
    expect(orders).toEqual(JSON.parse(readFileSync(FILE, 'utf8')));
  });

  it('are permutations of the same questions; variant 0 is the authored order; later variants differ', () => {
    for (const quiz of quizzes) {
      const authored = quiz.questions.map((q) => q.id);
      expect(quizVariant(quiz, 0).questions.map((q) => q.id)).toEqual(authored);
      expect(quizVariant(quiz, -1).questions.map((q) => q.id)).toEqual(authored);
      for (const v of [1, 2, 3]) {
        expect(quizVariant(quiz, v).questions.map((q) => q.id).sort()).toEqual([...authored].sort());
        expect(quizVariant(quiz, v).questions.map((q) => q.id)).toEqual(quizVariant(quiz, v).questions.map((q) => q.id));
      }
      const distinct = new Set(VARIANTS.map((v) => quizVariant(quiz, v).questions.map((q) => q.id).join()));
      expect(distinct.size, quiz.id).toBeGreaterThan(1);
    }
  });

  it('cannot change a grade: grading is by ids, so the same answers score the same in every variant', () => {
    const quiz = quizzes.find((q) => q.id === 'level-1');
    if (quiz === undefined) throw new Error('level-1');
    const score = (v: number) =>
      quizVariant(quiz, v)
        .questions.map((q) => (q.type === 'single_select' || q.type === 'multi_select' ? gradeResponse(q, { kind: 'choice', optionIds: [...q.correctIds] }) : q.type === 'numeric' ? gradeResponse(q, { kind: 'numeric', value: q.answer.value }) : gradeResponse(q, null)))
        .reduce((t, g) => t + g.attempt.score, 0);
    expect(new Set(VARIANTS.map(score))).toEqual(new Set([quiz.questions.length]));
  });
});
