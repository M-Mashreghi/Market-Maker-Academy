/**
 * Knowledge quizzes (TASK-5.3): one per course level, built from the check
 * questions of that level's lessons, in lesson order. Variants reorder the
 * questions with a seeded generator, so every variant is reproducible.
 */
import type { Academy } from '../../content/academy';
import { deriveStream, nextIntBelow } from '../../core/engine/prng';
import type { Question } from '../../content/schema';

export interface Quiz {
  readonly id: string;
  readonly title: string;
  readonly level: number;
  readonly lessonIds: readonly string[];
  readonly questions: readonly Question[];
}

export function quizzesOf(academy: Academy): readonly Quiz[] {
  return academy.course.levels
    .map((level) => {
      const questions = level.lessonIds.flatMap((lid) => {
        const lesson = academy.lessons.find((l) => l.id === lid);
        return (lesson?.checkQuestionIds ?? []).flatMap((qid) => {
          const q = academy.questions.get(qid);
          return q === undefined ? [] : [q];
        });
      });
      return {
        id: `level-${level.level}`,
        title: `Level ${level.level}: ${level.title}`,
        level: level.level,
        lessonIds: level.lessonIds,
        questions,
      };
    })
    .filter((q) => q.questions.length > 0);
}

/** Total points as a whole percentage of the question count. */
export function percentOf(points: number, questionCount: number): number {
  if (questionCount <= 0 || !Number.isFinite(points)) return 0;
  return Math.max(0, Math.min(100, Math.round((points / questionCount) * 100)));
}

/**
 * Exam variants (TASK-5.6.3): variant 0 is the authored order; variant n >= 1
 * shuffles the question order with a seeded, named PRNG stream, so a retake
 * looks different but every variant is reproducible. Grading uses question and
 * option ids, never positions, so a variant cannot change a score.
 */
export function quizVariant(quiz: Quiz, variant: number): Quiz {
  if (!Number.isSafeInteger(variant) || variant <= 0) return quiz;
  const stream = deriveStream('quiz-variants', `${quiz.id}/${variant}`);
  if (!stream.ok) return quiz;
  let state = stream.value;
  const order = [...quiz.questions];
  // Fisher-Yates from the end.
  for (let i = order.length - 1; i > 0; i -= 1) {
    const draw = nextIntBelow(state, i + 1);
    state = draw.state;
    const j = draw.value;
    [order[i], order[j]] = [order[j] as Question, order[i] as Question];
  }
  return { ...quiz, questions: order };
}
