/**
 * Question grading (TASK-5.1). The UI renders a `PublicQuestion`, which has no
 * answer key, explanation or expected order, and submits a `QuestionResponse`;
 * only `gradeResponse` reads the key. The result is an immutable attempt
 * snapshot naming the question id and version it was graded against.
 *
 * In a static, browser-only app the key still ships in the bundle: this split
 * keeps it out of every rendering and evaluation input (components, stored
 * attempts, exports), it does not make it secret.
 */
import type { BookLevel, Question, QuestionDifficulty, QuestionOption } from './schema';

export type PublicQuestion = {
  readonly id: string;
  readonly version: number;
  readonly lessonId: string;
  readonly difficulty: QuestionDifficulty;
  readonly prompt: string;
  readonly hintCount: number;
} & (
  | { readonly type: 'single_select' | 'multi_select'; readonly options: readonly QuestionOption[] }
  | { readonly type: 'numeric'; readonly unit: string }
  | { readonly type: 'action'; readonly book: { readonly bids: readonly BookLevel[]; readonly asks: readonly BookLevel[] } }
);

export type QuestionResponse =
  | { readonly kind: 'choice'; readonly optionIds: readonly string[] }
  | { readonly kind: 'numeric'; readonly value: number }
  | { readonly kind: 'order'; readonly order: { readonly kind: 'place_limit' | 'place_market'; readonly side: 'buy' | 'sell'; readonly priceTicks?: number; readonly quantity: number } };

/** What was answered, against which question version, and whether it was right. Frozen. */
export interface AttemptSnapshot {
  readonly questionId: string;
  readonly questionVersion: number;
  readonly type: Question['type'];
  readonly response: QuestionResponse;
  readonly correct: boolean;
  readonly hintsShown: number;
}

export interface GradeResult {
  readonly attempt: AttemptSnapshot;
  /** Shown only after grading. */
  readonly explanation: string;
}

/** The question without its answer key: safe to render before an answer. */
export function publicQuestion(q: Question): PublicQuestion {
  const base = { id: q.id, version: q.version, lessonId: q.lessonId, difficulty: q.difficulty, prompt: q.prompt, hintCount: q.hints.length };
  switch (q.type) {
    case 'single_select':
    case 'multi_select':
      return deepFreeze({ ...base, type: q.type, options: q.options.map((o) => ({ id: o.id, text: o.text })) });
    case 'numeric':
      return deepFreeze({ ...base, type: 'numeric', unit: q.answer.unit });
    case 'action':
      return deepFreeze({ ...base, type: 'action', book: { bids: q.action.book.bids.map((l) => ({ ...l })), asks: q.action.book.asks.map((l) => ({ ...l })) } });
  }
}

/** One hint, by position; hints never contain the key itself (content review). */
export function hintOf(q: Question, index: number): string | null {
  return q.hints[index] ?? null;
}

export function gradeResponse(q: Question, response: QuestionResponse, hintsShown = 0): GradeResult {
  const correct = isCorrect(q, response);
  const attempt: AttemptSnapshot = {
    questionId: q.id,
    questionVersion: q.version,
    type: q.type,
    response: structuredClone(response),
    correct,
    hintsShown: Math.max(0, Math.min(Math.trunc(hintsShown), q.hints.length)),
  };
  return { attempt: deepFreeze(attempt), explanation: q.explanation };
}

function isCorrect(q: Question, r: QuestionResponse): boolean {
  if (q.type === 'single_select' || q.type === 'multi_select') {
    if (r.kind !== 'choice') return false;
    const chosen = new Set(r.optionIds);
    if (chosen.size !== r.optionIds.length) return false;
    return chosen.size === q.correctIds.length && q.correctIds.every((id) => chosen.has(id));
  }
  if (q.type === 'numeric') {
    if (r.kind !== 'numeric' || !Number.isFinite(r.value)) return false;
    // A tiny allowance for decimal input such as 0.1 + 0.2.
    return Math.abs(r.value - q.answer.value) <= q.answer.tolerance + 1e-9;
  }
  if (q.type !== 'action' || r.kind !== 'order') return false;
  const e = q.action.expect;
  const o = r.order;
  if (o.kind !== e.kind || o.side !== e.side) return false;
  if (!Number.isSafeInteger(o.quantity) || o.quantity < e.minQuantity || o.quantity > e.maxQuantity) return false;
  if (e.kind === 'place_market') return o.priceTicks === undefined;
  return o.priceTicks !== undefined && Number.isSafeInteger(o.priceTicks) && o.priceTicks >= (e.minPriceTicks ?? Infinity) && o.priceTicks <= (e.maxPriceTicks ?? -Infinity);
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}

/** Parse a number typed by a person: digits, one decimal point, optional minus; commas as thousands separators. */
export function parseTypedNumber(text: string): number | null {
  const t = text.trim().replace(/,(?=\d{3}(\D|$))/g, '');
  if (!/^-?(\d+(\.\d*)?|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
