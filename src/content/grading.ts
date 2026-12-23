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
import type { BookLevel, ExpectedOrder, NumericAnswer, Question, QuestionDifficulty, QuestionOption } from './schema';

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
  /** Null when the question was left unanswered (a quiz submitted with gaps). */
  readonly response: QuestionResponse | null;
  /** Fully right. Only a fully right answer counts as correct in progress. */
  readonly correct: boolean;
  /** Partial credit from 0 to 1 (TASK-5.2.1); 1 exactly when `correct`. */
  readonly score: number;
  readonly hintsShown: number;
}

/** After grading, how each option should have been treated. */
export interface OptionFeedback {
  readonly optionId: string;
  readonly text: string;
  readonly chosen: boolean;
  readonly isAnswer: boolean;
}

export interface GradeResult {
  readonly attempt: AttemptSnapshot;
  /** Specific, accurate feedback lines about this response; shown after grading. */
  readonly feedback: readonly string[];
  /** For choice questions: every option, chosen or not, and whether it is an answer. */
  readonly options: readonly OptionFeedback[];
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

/**
 * Grade one response deterministically (TASK-5.2): plain comparisons only, no
 * expression evaluation, no generated text. A response of the wrong kind, or
 * with a non-finite or out-of-range number, is wrong with score 0.
 */
export function gradeResponse(q: Question, response: QuestionResponse | null, hintsShown = 0): GradeResult {
  const graded = response === null ? unanswered(q) : grade(q, response);
  const attempt: AttemptSnapshot = {
    questionId: q.id,
    questionVersion: q.version,
    type: q.type,
    response: structuredClone(response),
    correct: graded.score === 1,
    score: graded.score,
    hintsShown: Math.max(0, Math.min(Math.trunc(hintsShown), q.hints.length)),
  };
  return deepFreeze({ attempt, feedback: graded.feedback, options: graded.options, explanation: q.explanation });
}

interface Graded {
  readonly score: number;
  readonly feedback: readonly string[];
  readonly options: readonly OptionFeedback[];
}

function unanswered(q: Question): Graded {
  const options = 'options' in q ? q.options.map((o) => ({ optionId: o.id, text: o.text, chosen: false, isAnswer: q.correctIds.includes(o.id) })) : [];
  return { score: 0, feedback: ['No answer was given.'], options };
}

/** The answer a person gave, in words, for a review screen. */
export function describeResponse(q: PublicQuestion, r: QuestionResponse | null): string {
  if (r === null) return 'No answer';
  if (r.kind === 'choice' && 'options' in q) {
    const texts = q.options.filter((o) => r.optionIds.includes(o.id)).map((o) => o.text);
    return texts.length === 0 ? 'No answer' : texts.join('; ');
  }
  if (r.kind === 'numeric' && q.type === 'numeric') return `${formatNumber(r.value)} ${q.unit}`;
  if (r.kind === 'order') {
    const o = r.order;
    const what = `${o.side === 'buy' ? 'Buy' : 'Sell'} ${formatNumber(o.quantity)} ${o.quantity === 1 ? 'unit' : 'units'}`;
    return o.kind === 'place_market' ? `${what} with a market order` : `${what} with a limit order at ${formatNumber(o.priceTicks ?? 0)} ticks`;
  }
  return 'An answer that does not fit the question';
}

const WRONG_KIND: Graded = { score: 0, feedback: ['This answer does not fit the question.'], options: [] };

function grade(q: Question, r: QuestionResponse): Graded {
  if (q.type === 'single_select' || q.type === 'multi_select') return r.kind === 'choice' ? gradeChoice(q, r.optionIds) : WRONG_KIND;
  if (q.type === 'numeric') return r.kind === 'numeric' ? gradeNumber(q.answer, r.value) : WRONG_KIND;
  if (q.type === 'action' && r.kind === 'order') return gradeOrder(q.action.expect, r.order);
  return WRONG_KIND;
}

/**
 * Partial-credit policy for choice questions (TASK-5.2.1): each correct option
 * chosen earns 1, each wrong option chosen costs 1, divided by the number of
 * correct options and floored at 0. Choosing everything therefore never scores
 * well, and a single-select answer is 1 or 0. A repeated or unknown option id
 * makes the response invalid (score 0).
 */
export function choiceScore(correctIds: readonly string[], optionIds: readonly string[], chosen: readonly string[]): number {
  if (chosen.length > optionIds.length) return 0;
  const set = new Set(chosen);
  if (set.size !== chosen.length || chosen.some((id) => !optionIds.includes(id)) || set.size === 0) return 0;
  const right = correctIds.filter((id) => set.has(id)).length;
  const wrong = set.size - right;
  return Math.max(0, right - wrong) / correctIds.length;
}

function gradeChoice(q: Extract<Question, { options: unknown }>, chosen: readonly string[]): Graded {
  const ids = q.options.map((o) => o.id);
  const score = choiceScore(q.correctIds, ids, chosen);
  const options = q.options.map((o) => ({ optionId: o.id, text: o.text, chosen: chosen.includes(o.id), isAnswer: q.correctIds.includes(o.id) }));
  const missed = options.filter((o) => o.isAnswer && !o.chosen).length;
  const extra = options.filter((o) => !o.isAnswer && o.chosen).length;
  const feedback: string[] = [];
  if (new Set(chosen).size !== chosen.length || chosen.some((id) => !ids.includes(id))) feedback.push('This answer does not fit the question.');
  else if (score === 1) feedback.push(q.type === 'multi_select' ? `You chose all ${q.correctIds.length} right answers and nothing else.` : 'You chose the right answer.');
  else if (q.type === 'single_select') feedback.push('That option is not the answer.');
  else {
    if (missed > 0) feedback.push(`You missed ${missed} right ${missed === 1 ? 'answer' : 'answers'}.`);
    if (extra > 0) feedback.push(`You chose ${extra} ${extra === 1 ? 'option that is' : 'options that are'} not right.`);
    feedback.push(`Partial credit: ${Math.round(score * 100)}%.`);
  }
  return { score, feedback, options };
}

/** The largest distance from the key that still counts as right. */
export function allowedError(answer: NumericAnswer): number {
  // A tiny absolute allowance absorbs binary rounding such as 0.1 + 0.2.
  return Math.max(answer.tolerance, (answer.relativeTolerance ?? 0) * Math.abs(answer.value)) + 1e-9;
}

function gradeNumber(answer: NumericAnswer, value: number): Graded {
  if (!Number.isFinite(value) || Math.abs(value) > MAX_TYPED) return { score: 0, feedback: ['That is not a usable number.'], options: [] };
  const off = value - answer.value;
  if (Math.abs(off) <= allowedError(answer)) return { score: 1, feedback: [`${formatNumber(value)} ${answer.unit} is within the accepted range.`], options: [] };
  const offByTens = answer.value !== 0 && value !== 0 && Math.sign(value) === Math.sign(answer.value) && Math.abs(Math.log10(Math.abs(value / answer.value))) > 0.9;
  const feedback = [`${formatNumber(value)} ${answer.unit} is too ${off > 0 ? 'high' : 'low'}.`];
  if (Math.sign(value) !== Math.sign(answer.value) && value !== 0 && answer.value !== 0) feedback.push('Check the sign: is this a gain or a loss?');
  else if (offByTens) feedback.push('It is off by about a factor of ten or more: check the units and the decimal point.');
  return { score: 0, feedback, options: [] };
}

function gradeOrder(e: ExpectedOrder, o: Extract<QuestionResponse, { kind: 'order' }>['order']): Graded {
  const feedback: string[] = [];
  if (o.kind !== e.kind) feedback.push(e.kind === 'place_limit' ? 'A market order trades at once; this needs a limit order.' : 'This needs a market order, which trades at once.');
  if (o.side !== e.side) feedback.push(`The side is wrong: this needs a ${e.side} order.`);
  if (!Number.isSafeInteger(o.quantity) || o.quantity < e.minQuantity || o.quantity > e.maxQuantity) feedback.push(`The quantity is ${Number.isSafeInteger(o.quantity) && o.quantity > e.maxQuantity ? 'too large' : 'too small'}.`);
  if (o.kind === 'place_limit' && e.kind === 'place_limit') {
    const p = o.priceTicks;
    if (p === undefined || !Number.isSafeInteger(p)) feedback.push('A limit order needs a whole-tick price.');
    else if (p < (e.minPriceTicks ?? 0)) feedback.push('The limit price is too low.');
    else if (p > (e.maxPriceTicks ?? Number.MAX_SAFE_INTEGER)) feedback.push('The limit price is too high.');
  }
  if (o.kind === 'place_market' && o.priceTicks !== undefined) feedback.push('A market order has no price.');
  if (feedback.length === 0) return { score: 1, feedback: ['This order does what the question asks.'], options: [] };
  return { score: 0, feedback, options: [] };
}

function formatNumber(n: number): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    for (const v of Object.values(value)) deepFreeze(v);
    Object.freeze(value);
  }
  return value;
}

/** The longest typed answer read at all (TASK-5.7.4); inputs also stop there. */
export const MAX_INPUT_LENGTH = 32;

/** The largest magnitude a typed answer may have. */
export const MAX_TYPED = 1e12;

const PLAIN = /^-?(\d+(\.\d*)?|\.\d+)$/;
const GROUPED = /^-?\d{1,3}(,\d{3})+(\.\d*)?$/;

/**
 * Parse a number typed by a person (TASK-5.2.4), without `eval` or `Number()`
 * guessing: an optional minus, digits, one decimal point, and commas only as
 * correct thousands groups. Exponents, hex, `Infinity`, `NaN`, spaces inside
 * the number and anything beyond +/-1e12 are refused.
 */
export function parseTypedNumber(text: string): number | null {
  if (text.length > MAX_INPUT_LENGTH) return null;
  const t = text.trim();
  if (!PLAIN.test(t) && !GROUPED.test(t)) return null;
  const n = Number(t.replaceAll(',', ''));
  return Number.isFinite(n) && Math.abs(n) <= MAX_TYPED ? n : null;
}

export type NumericParse = { readonly ok: true; readonly value: number } | { readonly ok: false; readonly reason: 'empty' | 'not_a_number' | 'wrong_unit' };

/** Accepted spellings of a unit: itself and, for a plural ending in "s", the singular. */
function unitForms(unit: string): readonly string[] {
  const u = unit.toLowerCase();
  return u.endsWith('s') && u.length > 2 ? [u, u.slice(0, -1)] : [u];
}

/**
 * Parse a numeric answer that may end with the question's unit (TASK-5.2.3):
 * "0.4", "0.4 ticks" and "0.4 tick" are the same answer; "0.4 cents" is
 * refused as the wrong unit rather than guessed.
 */
export function parseNumericAnswer(text: string, unit: string): NumericParse {
  if (text.length > MAX_INPUT_LENGTH) return { ok: false, reason: 'not_a_number' };
  const t = text.trim();
  if (t === '') return { ok: false, reason: 'empty' };
  const m = /^(.*?)\s*([a-zA-Z%][a-zA-Z ]*)$/.exec(t);
  let number = t;
  if (m !== null) {
    const [, num = '', word = ''] = m;
    if (!unitForms(unit).includes(word.trim().toLowerCase())) return parseTypedNumber(num) === null ? { ok: false, reason: 'not_a_number' } : { ok: false, reason: 'wrong_unit' };
    number = num;
  }
  const value = parseTypedNumber(number);
  return value === null ? { ok: false, reason: 'not_a_number' } : { ok: true, value };
}
