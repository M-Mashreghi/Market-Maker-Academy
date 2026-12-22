/** What to read next and how each skill is going (TASK-3.6.2, 3.6.4). */
import type { Academy } from './academy';
import { statusOf, type ProgressStore } from './progress';
import type { Lesson } from './schema';

export interface Recommendation {
  readonly lesson: Lesson;
  /** 'continue': started, not finished. 'next': the first unread lesson whose prerequisites are read. */
  readonly reason: 'continue' | 'next' | 'start';
}

/** The lesson to suggest, or null when every lesson is read. */
export function recommendNext(academy: Academy, store: ProgressStore): Recommendation | null {
  const status = (id: string) => statusOf(store.get(id));
  const started = academy.lessons.find((l) => status(l.id) === 'in_progress');
  if (started !== undefined) return { lesson: started, reason: 'continue' };
  const unread = academy.lessons.filter((l) => status(l.id) !== 'read');
  const ready = unread.find((l) => l.prerequisites.every((p) => status(p) === 'read'));
  const lesson = ready ?? unread[0];
  if (lesson === undefined) return null;
  return { lesson, reason: academy.lessons.every((l) => status(l.id) === 'not_started') ? 'start' : 'next' };
}

export interface SkillSummary {
  readonly tag: string;
  readonly lessonsRead: number;
  readonly lessons: number;
  /** Check questions of these lessons answered correctly at least once. */
  readonly questionsCorrect: number;
  readonly questionsTried: number;
  readonly questions: number;
}

export function skillSummaries(academy: Academy, store: ProgressStore): SkillSummary[] {
  const tags = new Map<string, Lesson[]>();
  for (const l of academy.lessons) for (const t of l.skillTags) tags.set(t, [...(tags.get(t) ?? []), l]);
  return [...tags.entries()]
    .map(([tag, lessons]) => {
      const qids = lessons.flatMap((l) => l.checkQuestionIds);
      const tried = qids.map((q) => store.attemptsOf(q)).filter((a) => a !== null);
      return {
        tag,
        lessonsRead: lessons.filter((l) => statusOf(store.get(l.id)) === 'read').length,
        lessons: lessons.length,
        questionsCorrect: tried.filter((a) => a.correct > 0).length,
        questionsTried: tried.length,
        questions: qids.length,
      };
    })
    .sort((a, b) => a.tag.localeCompare(b.tag, 'en'));
}

/** "order-book" -> "Order book". */
export const skillLabel = (tag: string) => tag.charAt(0).toUpperCase() + tag.slice(1).replace(/-/g, ' ');
