/**
 * Knowledge quizzes (TASK-5.3): one per course level, built from the check
 * questions of that level's lessons, in lesson order. Nothing here is random,
 * so a quiz always has the same questions in the same order.
 */
import type { Academy } from "../../content/academy";
import type { Question } from "../../content/schema";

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
