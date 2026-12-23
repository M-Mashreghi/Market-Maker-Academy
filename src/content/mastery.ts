/**
 * Skill mastery from stored attempts (TASK-5.5). Every number here is a pure
 * function of the saved progress record and the shipped content, so the same
 * record always gives the same mastery. Nothing is sent anywhere.
 *
 * Evidence per skill: each check question of a lesson tagged with the skill,
 * weighted by difficulty (beginner 1, intermediate 2, advanced 3), and each
 * timed decision exam tagged with it (weight 3). A question counts 1 when its
 * last answer was right, 0.5 when it was right before but not last time, and
 * 0 when never right. An exam counts its last score out of 100.
 */
import type { Academy } from './academy';
import type { ProgressStore } from './progress';
import type { Lesson, QuestionDifficulty } from './schema';

/** A scored challenge outside the question bank, such as a timed decision exam. */
export interface Challenge {
  readonly id: string;
  readonly title: string;
  readonly skillTags: readonly string[];
}

export type MasteryStatus = 'not_attempted' | 'insufficient' | 'needs_review' | 'developing' | 'mastered';

export interface EvidenceItem {
  readonly kind: 'question' | 'challenge';
  readonly id: string;
  /** The lesson a question comes from; null for a challenge. */
  readonly lessonId: string | null;
  readonly weight: number;
  /** 0 to 1, or null when not attempted. */
  readonly value: number | null;
}

export interface SkillMastery {
  readonly tag: string;
  readonly status: MasteryStatus;
  /** Weighted percentage over attempted items, 0 to 100; null when nothing is attempted. */
  readonly score: number | null;
  readonly attemptedItems: number;
  readonly totalItems: number;
  readonly attemptedWeight: number;
  readonly evidence: readonly EvidenceItem[];
}

export const DIFFICULTY_WEIGHT: Readonly<Record<QuestionDifficulty, number>> = { beginner: 1, intermediate: 2, advanced: 3 };
export const CHALLENGE_WEIGHT = 3;
/** Minimum evidence before any level is given: two items and a weight of 4, so one easy item can never master a skill. */
export const MIN_ITEMS = 2;
export const MIN_WEIGHT = 4;
export const MASTERED_AT = 80;
export const DEVELOPING_AT = 50;

export function statusFor(score: number | null, attemptedItems: number, attemptedWeight: number): MasteryStatus {
  if (score === null || attemptedItems === 0) return 'not_attempted';
  if (attemptedItems < MIN_ITEMS || attemptedWeight < MIN_WEIGHT) return 'insufficient';
  if (score >= MASTERED_AT) return 'mastered';
  return score >= DEVELOPING_AT ? 'developing' : 'needs_review';
}

export function skillMastery(academy: Academy, store: ProgressStore, challenges: readonly Challenge[] = []): SkillMastery[] {
  const tags = new Set<string>();
  for (const l of academy.lessons) for (const t of l.skillTags) tags.add(t);
  for (const c of challenges) for (const t of c.skillTags) tags.add(t);
  return [...tags]
    .sort((a, b) => a.localeCompare(b, 'en'))
    .map((tag) => {
      const evidence: EvidenceItem[] = [];
      for (const lesson of academy.lessons.filter((l) => l.skillTags.includes(tag))) {
        for (const qid of lesson.checkQuestionIds) {
          const q = academy.questions.get(qid);
          if (q === undefined) continue;
          const a = store.attemptsOf(qid);
          const value = a === null ? null : a.lastCorrect ? 1 : a.correct > 0 ? 0.5 : 0;
          evidence.push({ kind: 'question', id: qid, lessonId: lesson.id, weight: DIFFICULTY_WEIGHT[q.difficulty], value });
        }
      }
      for (const c of challenges.filter((x) => x.skillTags.includes(tag))) {
        const r = store.quizOf(c.id);
        evidence.push({ kind: 'challenge', id: c.id, lessonId: null, weight: CHALLENGE_WEIGHT, value: r === null ? null : r.lastPercent / 100 });
      }
      const attempted = evidence.filter((e) => e.value !== null);
      const attemptedWeight = attempted.reduce((t, e) => t + e.weight, 0);
      const score = attempted.length === 0 ? null : Math.round((100 * attempted.reduce((t, e) => t + e.weight * (e.value ?? 0), 0)) / attemptedWeight);
      return { tag, status: statusFor(score, attempted.length, attemptedWeight), score, attemptedItems: attempted.length, totalItems: evidence.length, attemptedWeight, evidence };
    });
}

export interface ReviewSuggestion {
  readonly lesson: Lesson;
  readonly tag: string;
  readonly reason: string;
}

/**
 * Lessons to review (TASK-5.5.3): from the weakest skills with enough
 * evidence (needs review first, then developing), the lessons whose check
 * questions were last answered wrongly. Skills without enough evidence are
 * never called weak. At most `limit` lessons, each once.
 */
export function reviewSuggestions(academy: Academy, mastery: readonly SkillMastery[], limit = 3): ReviewSuggestion[] {
  const weak = mastery
    .filter((m) => m.status === 'needs_review' || m.status === 'developing')
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0) || a.tag.localeCompare(b.tag, 'en'));
  const out: ReviewSuggestion[] = [];
  const seen = new Set<string>();
  for (const m of weak) {
    for (const e of m.evidence) {
      if (out.length >= limit) return out;
      if (e.kind !== 'question' || e.lessonId === null || e.value === null || e.value === 1 || seen.has(e.lessonId)) continue;
      const lesson = academy.lessons.find((l) => l.id === e.lessonId);
      if (lesson === undefined) continue;
      seen.add(e.lessonId);
      out.push({ lesson, tag: m.tag, reason: `${MASTERY_LABEL[m.status]} in ${m.tag.replace(/-/g, ' ')} (${m.score ?? 0}%), and your last answer to question ${e.id} here was not right.` });
    }
  }
  return out;
}

export const MASTERY_LABEL: Readonly<Record<MasteryStatus, string>> = {
  not_attempted: 'Not attempted yet',
  insufficient: 'Not enough evidence yet',
  needs_review: 'Needs review',
  developing: 'Developing',
  mastered: 'Mastered',
};

/** One line for a table cell: status, then the number behind it. */
export function masteryText(m: SkillMastery): string {
  if (m.status === 'not_attempted') return `${MASTERY_LABEL.not_attempted} (0 of ${m.totalItems} items)`;
  if (m.status === 'insufficient') return `${MASTERY_LABEL.insufficient} (${m.attemptedItems} of ${m.totalItems} items tried)`;
  return `${MASTERY_LABEL[m.status]}: ${m.score ?? 0}% from ${m.attemptedItems} of ${m.totalItems} items`;
}
