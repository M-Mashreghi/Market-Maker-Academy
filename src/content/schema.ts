/**
 * Academy content contracts (TASK-3.1.1): course (levels = chapters), lesson
 * v2, glossary (concepts) and check question. Content is DATA, validated here
 * before anything is displayed; the same rules are enforced offline by
 * scripts/contract_validator.py against specs/schemas/*.json. Validation never
 * throws for bad input: it returns every problem with a JSON path.
 */

export type LessonId = string;

export type ReviewStatus = 'draft' | 'technical_review' | 'approved';

export interface CourseLevel {
  readonly level: number;
  readonly title: string;
  readonly summary: string;
  readonly lessonIds: readonly LessonId[];
}

export interface Course {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly version: number;
  readonly title: string;
  readonly levels: readonly CourseLevel[];
}

export interface GlossaryTerm {
  readonly id: string;
  readonly term: string;
  readonly definition: string;
  readonly related?: readonly string[];
}

export interface Glossary {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly version: number;
  readonly terms: readonly GlossaryTerm[];
}

export type LabKind = 'quote_spread' | 'order_trace' | 'expected_value' | 'market_sandbox';

export interface LabParams {
  readonly bidTicks?: number;
  readonly askTicks?: number;
  readonly size?: number;
  readonly seed?: string;
  readonly scenarioId?: string;
  readonly runSeconds?: number;
  /** order_trace: start as a limit order at this price. */
  readonly limitTicks?: number;
  /** order_trace: 'levels' (three price levels a side) or 'queue' (three sellers at one price, one of them you). */
  readonly book?: 'levels' | 'queue';
}

export interface FormulaVariable {
  readonly symbol: string;
  readonly meaning: string;
  readonly unit: string;
}

export type TextBlockKind = 'introduction' | 'explanation' | 'worked_example' | 'warning';

export type LessonBlock =
  | { readonly kind: TextBlockKind; readonly title?: string; readonly text: string }
  | { readonly kind: 'formula'; readonly title?: string; readonly expression: string; readonly variables: readonly FormulaVariable[]; readonly text: string }
  | { readonly kind: 'lab'; readonly title?: string; readonly lab: LabKind; readonly params: LabParams; readonly text: string };

export interface Lesson {
  readonly schemaVersion: 2;
  readonly id: LessonId;
  readonly version: number;
  readonly level: number;
  readonly title: string;
  readonly summary: string;
  readonly estimatedMinutes: number;
  readonly prerequisites: readonly LessonId[];
  readonly learningObjectives: readonly string[];
  readonly skillTags: readonly string[];
  readonly glossaryTerms: readonly string[];
  readonly blocks: readonly LessonBlock[];
  readonly practice: { readonly scenarioId: string; readonly text: string };
  readonly checkQuestionIds: readonly string[];
  readonly reviewStatus: ReviewStatus;
}

export interface QuestionOption {
  readonly id: string;
  readonly text: string;
}

export type QuestionDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type QuestionCategory = 'calculation' | 'market_event' | 'risk_misconception';

/** Fields every question has (question schema v2, TASK-5.1). */
interface QuestionBase {
  readonly schemaVersion: 2;
  /** Stable id; `version` grows when the question's meaning or key changes. */
  readonly id: string;
  readonly version: number;
  readonly lessonId: LessonId;
  readonly difficulty: QuestionDifficulty;
  /** Recall of a concept, or use of it in a situation (TASK-5.6 coverage). */
  readonly assesses: 'knowledge' | 'application';
  /** Coverage categories from docs/ASSESSMENT_PROTOCOL.md; empty when absent in the file. */
  readonly categories: readonly QuestionCategory[];
  readonly prompt: string;
  /** Up to three hints, shown one at a time on request; empty when absent in the file. */
  readonly hints: readonly string[];
  readonly explanation: string;
  readonly reviewStatus: ReviewStatus;
}

/**
 * A numeric answer key (TASK-5.2.3). A response is correct when it is within
 * `tolerance` (absolute, in `unit`) or within `relativeTolerance` (a fraction
 * of |value|) of `value`, whichever allows more.
 */
export interface NumericAnswer {
  readonly value: number;
  readonly tolerance: number;
  readonly relativeTolerance?: number;
  readonly unit: string;
}

export interface BookLevel {
  readonly priceTicks: number;
  readonly quantity: number;
}

/** The order an action question expects: kind, side and inclusive ranges. */
export interface ExpectedOrder {
  readonly kind: 'place_limit' | 'place_market';
  readonly side: 'buy' | 'sell';
  /** Inclusive limit price range; only for limit orders. */
  readonly minPriceTicks?: number;
  readonly maxPriceTicks?: number;
  readonly minQuantity: number;
  readonly maxQuantity: number;
}

export type Question = QuestionBase &
  (
    | { readonly type: 'single_select' | 'multi_select'; readonly options: readonly QuestionOption[]; readonly correctIds: readonly string[] }
    | { readonly type: 'numeric'; readonly answer: NumericAnswer }
    | { readonly type: 'action'; readonly action: { readonly book: { readonly bids: readonly BookLevel[]; readonly asks: readonly BookLevel[] }; readonly expect: ExpectedOrder } }
  );

export type Validated<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly problems: readonly string[] };

// ---------------------------------------------------------------------------
// Lesson markup

const TERM_LINK = /\[\[([a-z][a-z0-9-]*)(\|[^\][|]+)?\]\]/g;

/**
 * Lesson text is a small safe markup: paragraphs, "- " lists, **bold**,
 * *emphasis*, `code`, [[term]] and [[term|label]]. No HTML and no links.
 */
export function markupProblems(text: string): string[] {
  const problems: string[] = [];
  if (/<[A-Za-z/!]/.test(text)) problems.push('contains an HTML tag; lesson text is plain markup only');
  if (/https?:\/\/|www\.|\]\(/.test(text)) problems.push('contains a link; lessons may not link outside the app');
  const rest = text.replace(TERM_LINK, '');
  if (rest.includes('[[') || rest.includes(']]')) problems.push('has a malformed [[term]] link');
  return problems;
}

/** Term ids linked from a text, in order of appearance. */
export function linkedTerms(text: string): string[] {
  return [...text.matchAll(TERM_LINK)].map((m) => m[1] as string);
}

// ---------------------------------------------------------------------------
// A tiny checker that records problems with paths

export type Obj = Record<string, unknown>;

export class Checker {
  readonly problems: string[] = [];
  fail(path: string, message: string): void {
    this.problems.push(`${path}: ${message}`);
  }
  object(value: unknown, path: string, required: readonly string[], optional: readonly string[] = []): value is Obj {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      this.fail(path, 'expected an object');
      return false;
    }
    const allowed = new Set([...required, ...optional]);
    for (const key of required) if (!(key in value)) this.fail(path, `missing required property "${key}"`);
    for (const key of Object.keys(value)) if (!allowed.has(key)) this.fail(path, `unexpected property "${key}"`);
    return true;
  }
  string(value: unknown, path: string, min: number, max: number, pattern?: RegExp): value is string {
    if (typeof value !== 'string') return this.fail(path, 'expected a string'), false;
    if (value.length < min || value.length > max) return this.fail(path, `expected ${min} to ${max} characters, found ${value.length}`), false;
    if (pattern !== undefined && !pattern.test(value)) return this.fail(path, `"${value}" does not match ${pattern.source}`), false;
    return true;
  }
  int(value: unknown, path: string, min: number, max: number): value is number {
    if (typeof value !== 'number' || !Number.isSafeInteger(value)) return this.fail(path, 'expected an integer'), false;
    if (value < min || value > max) return this.fail(path, `expected an integer from ${min} to ${max}, found ${value}`), false;
    return true;
  }
  oneOf<T extends string>(value: unknown, path: string, allowed: readonly T[]): value is T {
    if (typeof value !== 'string' || !(allowed as readonly string[]).includes(value)) return this.fail(path, `expected one of ${allowed.join(', ')}`), false;
    return true;
  }
  array(value: unknown, path: string, min: number, max: number, each: (item: unknown, path: string) => void): value is unknown[] {
    if (!Array.isArray(value)) return this.fail(path, 'expected an array'), false;
    if (value.length < min || value.length > max) return this.fail(path, `expected ${min} to ${max} items, found ${value.length}`), false;
    value.forEach((item, i) => each(item, `${path}[${i}]`));
    return true;
  }
  unique(values: readonly unknown[], path: string, what: string): void {
    if (new Set(values).size !== values.length) this.fail(path, `duplicate ${what}`);
  }
  markup(value: unknown, path: string, max = 4_000): void {
    if (this.string(value, path, 5, max)) for (const p of markupProblems(value)) this.fail(path, p);
  }
  done<T>(value: unknown): Validated<T> {
    return this.problems.length === 0 ? { ok: true, value: value as T } : { ok: false, problems: this.problems };
  }
}

const LESSON_ID = /^L[0-9]{2}$/;
const QUESTION_ID = /^Q[0-9]{3}$/;
const SCENARIO_ID = /^S[0-9]{2}$/;
const TERM_ID = /^[a-z][a-z0-9-]{1,39}$/;
const SLUG = /^[a-z][a-z0-9-]{1,31}$/;

const BLOCK_FIELDS: Record<LessonBlock['kind'], readonly string[]> = {
  introduction: ['text'],
  explanation: ['text'],
  worked_example: ['text'],
  warning: ['text'],
  formula: ['expression', 'variables', 'text'],
  lab: ['lab', 'text', 'params'],
};

/** Parameters each lab needs, then the ones it may take. */
export const LAB_PARAMS: Record<LabKind, readonly [readonly (keyof LabParams)[], readonly (keyof LabParams)[]]> = {
  quote_spread: [['bidTicks', 'askTicks'], []],
  order_trace: [['size'], ['limitTicks', 'book']],
  expected_value: [[], []],
  market_sandbox: [['scenarioId', 'seed', 'runSeconds'], ['bidTicks', 'askTicks', 'size']],
};

function checkLabParams(c: Checker, lab: LabKind, params: unknown, path: string): void {
  const [need, may] = LAB_PARAMS[lab];
  if (!c.object(params, path, need, may)) return;
  const p = params as LabParams;
  if (p.bidTicks !== undefined) c.int(p.bidTicks, `${path}.bidTicks`, 1, 1_000_000);
  if (p.askTicks !== undefined) c.int(p.askTicks, `${path}.askTicks`, 1, 1_000_000);
  if (p.size !== undefined) c.int(p.size, `${path}.size`, 1, 100);
  if (p.seed !== undefined) c.string(p.seed, `${path}.seed`, 1, 32, /^[a-z0-9-]{1,32}$/);
  if (p.scenarioId !== undefined) c.string(p.scenarioId, `${path}.scenarioId`, 3, 3, SCENARIO_ID);
  if (p.runSeconds !== undefined) c.int(p.runSeconds, `${path}.runSeconds`, 5, 600);
  if (p.limitTicks !== undefined) c.int(p.limitTicks, `${path}.limitTicks`, 9_990, 10_010);
  if (p.book !== undefined) c.oneOf(p.book, `${path}.book`, ['levels', 'queue']);
  if (typeof p.bidTicks === 'number' && typeof p.askTicks === 'number' && p.bidTicks >= p.askTicks) c.fail(path, 'bidTicks must be below askTicks');
}

function checkBlock(c: Checker, block: unknown, path: string): boolean {
  if (typeof block !== 'object' || block === null || !('kind' in block)) return c.fail(path, 'expected a block with a kind'), false;
  const kind = (block as Obj).kind;
  if (!c.oneOf(kind, `${path}.kind`, Object.keys(BLOCK_FIELDS) as LessonBlock['kind'][])) return false;
  if (!c.object(block, path, ['kind', ...BLOCK_FIELDS[kind]], ['title'])) return false;
  const b = block as Obj;
  if ('title' in b) c.string(b.title, `${path}.title`, 3, 80);
  c.markup(b.text, `${path}.text`);
  if (kind === 'formula') {
    c.string(b.expression, `${path}.expression`, 3, 120);
    c.array(b.variables, `${path}.variables`, 1, 8, (v, vp) => {
      if (!c.object(v, vp, ['symbol', 'meaning', 'unit'])) return;
      const x = v as Obj;
      c.string(x.symbol, `${vp}.symbol`, 1, 20);
      c.string(x.meaning, `${vp}.meaning`, 3, 120);
      c.string(x.unit, `${vp}.unit`, 1, 40);
    });
  }
  if (kind === 'lab' && c.oneOf(b.lab, `${path}.lab`, Object.keys(LAB_PARAMS) as LabKind[])) checkLabParams(c, b.lab, b.params, `${path}.params`);
  return kind === 'lab';
}

export function validateLesson(value: unknown): Validated<Lesson> {
  const c = new Checker();
  const required = ['schemaVersion', 'id', 'version', 'level', 'title', 'summary', 'estimatedMinutes', 'prerequisites', 'learningObjectives', 'skillTags', 'glossaryTerms', 'blocks', 'practice', 'checkQuestionIds', 'reviewStatus'];
  if (!c.object(value, '$', required)) return c.done(value);
  const v = value as Obj;
  if (v.schemaVersion !== 2) c.fail('$.schemaVersion', `this app reads lesson schema version 2, found ${JSON.stringify(v.schemaVersion)}`);
  c.string(v.id, '$.id', 3, 3, LESSON_ID);
  c.int(v.version, '$.version', 1, 1_000_000);
  c.int(v.level, '$.level', 1, 8);
  c.string(v.title, '$.title', 3, 80);
  c.string(v.summary, '$.summary', 10, 240);
  c.int(v.estimatedMinutes, '$.estimatedMinutes', 1, 60);
  if (c.array(v.prerequisites, '$.prerequisites', 0, 5, (x, p) => c.string(x, p, 3, 3, LESSON_ID))) {
    c.unique(v.prerequisites, '$.prerequisites', 'entries');
    if (v.prerequisites.includes(v.id)) c.fail('$.prerequisites', 'a lesson cannot require itself');
  }
  c.array(v.learningObjectives, '$.learningObjectives', 1, 8, (x, p) => c.string(x, p, 6, 200));
  if (c.array(v.skillTags, '$.skillTags', 1, 6, (x, p) => c.string(x, p, 2, 40, TERM_ID))) c.unique(v.skillTags, '$.skillTags', 'entries');
  if (c.array(v.glossaryTerms, '$.glossaryTerms', 0, 12, (x, p) => c.string(x, p, 2, 40, TERM_ID))) c.unique(v.glossaryTerms, '$.glossaryTerms', 'entries');
  let labs = 0;
  if (c.array(v.blocks, '$.blocks', 2, 20, (b, p) => (labs += checkBlock(c, b, p) ? 1 : 0)) && labs === 0) c.fail('$.blocks', 'a lesson needs at least one lab block (an interactive example)');
  if (c.object(v.practice, '$.practice', ['scenarioId', 'text'])) {
    const p = v.practice as Obj;
    c.string(p.scenarioId, '$.practice.scenarioId', 3, 3, SCENARIO_ID);
    c.string(p.text, '$.practice.text', 10, 240);
  }
  if (c.array(v.checkQuestionIds, '$.checkQuestionIds', 0, 10, (x, p) => c.string(x, p, 4, 4, QUESTION_ID))) c.unique(v.checkQuestionIds, '$.checkQuestionIds', 'question ids');
  c.oneOf(v.reviewStatus, '$.reviewStatus', ['draft', 'technical_review', 'approved'] as const);
  return c.done(value);
}

export function validateCourse(value: unknown): Validated<Course> {
  const c = new Checker();
  if (!c.object(value, '$', ['schemaVersion', 'id', 'version', 'title', 'levels'])) return c.done(value);
  const v = value as Obj;
  if (v.schemaVersion !== 1) c.fail('$.schemaVersion', 'expected 1');
  c.string(v.id, '$.id', 2, 32, SLUG);
  c.int(v.version, '$.version', 1, 1_000_000);
  c.string(v.title, '$.title', 3, 80);
  const ok = c.array(v.levels, '$.levels', 1, 8, (lv, p) => {
    if (!c.object(lv, p, ['level', 'title', 'summary', 'lessonIds'])) return;
    const l = lv as Obj;
    c.int(l.level, `${p}.level`, 1, 8);
    c.string(l.title, `${p}.title`, 3, 60);
    c.string(l.summary, `${p}.summary`, 10, 240);
    c.array(l.lessonIds, `${p}.lessonIds`, 0, 6, (x, xp) => c.string(x, xp, 3, 3, LESSON_ID));
  });
  if (ok && c.problems.length === 0) {
    const levels = (v.levels as CourseLevel[]).map((l) => l.level);
    if (levels.some((l, i) => l !== i + 1)) c.fail('$.levels', `levels must be 1, 2, 3 ... in order, found ${levels.join(', ')}`);
    c.unique((v.levels as CourseLevel[]).flatMap((l) => l.lessonIds), '$.levels', 'lesson ids');
  }
  return c.done(value);
}

export function validateGlossary(value: unknown): Validated<Glossary> {
  const c = new Checker();
  if (!c.object(value, '$', ['schemaVersion', 'id', 'version', 'terms'])) return c.done(value);
  const v = value as Obj;
  if (v.schemaVersion !== 1) c.fail('$.schemaVersion', 'expected 1');
  c.string(v.id, '$.id', 2, 32, SLUG);
  c.int(v.version, '$.version', 1, 1_000_000);
  const ok = c.array(v.terms, '$.terms', 1, 200, (t, p) => {
    if (!c.object(t, p, ['id', 'term', 'definition'], ['related'])) return;
    const x = t as Obj;
    c.string(x.id, `${p}.id`, 2, 40, TERM_ID);
    c.string(x.term, `${p}.term`, 2, 60);
    c.markup(x.definition, `${p}.definition`, 600);
    if ('related' in x) c.array(x.related, `${p}.related`, 0, 6, (r, rp) => c.string(r, rp, 2, 40, TERM_ID));
  });
  if (ok && c.problems.length === 0) {
    const terms = v.terms as GlossaryTerm[];
    const ids = new Set(terms.map((t) => t.id));
    c.unique(terms.map((t) => t.id), '$.terms', 'term ids');
    terms.forEach((t, i) => (t.related ?? []).forEach((r) => !ids.has(r) && c.fail(`$.terms[${i}].related`, `unknown term "${r}"`)));
  }
  return c.done(value);
}

/** An option's text for duplicate checks: lower case; letters, digits, signs and points kept. */
export const optionKey = (text: string) => text.toLowerCase().replace(/[^a-z0-9.+-]+/g, ' ').trim();

const QUESTION_FIELDS: Readonly<Record<string, readonly string[]>> = {
  single_select: ['options', 'correctIds'],
  multi_select: ['options', 'correctIds'],
  numeric: ['answer'],
  action: ['action'],
};

/**
 * Question schema v2 (TASK-5.1): four types, each with exactly its own answer
 * key, plus checks that every question can be answered and only one way.
 */
export function validateQuestion(value: unknown): Validated<Question> {
  const c = new Checker();
  const common = ['schemaVersion', 'id', 'version', 'lessonId', 'type', 'difficulty', 'assesses', 'prompt', 'explanation', 'reviewStatus'];
  const type = typeof value === 'object' && value !== null ? (value as Obj).type : undefined;
  const own = typeof type === 'string' ? (QUESTION_FIELDS[type] ?? []) : [];
  if (!c.object(value, '$', [...common, ...own], ['hints', 'categories'])) return c.done(value);
  const v = value as Obj;
  if (v.schemaVersion !== 2) c.fail('$.schemaVersion', 'expected 2');
  c.string(v.id, '$.id', 4, 4, QUESTION_ID);
  c.int(v.version, '$.version', 1, 1_000);
  c.string(v.lessonId, '$.lessonId', 3, 3, LESSON_ID);
  c.oneOf(v.type, '$.type', ['single_select', 'multi_select', 'numeric', 'action'] as const);
  c.oneOf(v.difficulty, '$.difficulty', ['beginner', 'intermediate', 'advanced'] as const);
  c.oneOf(v.assesses, '$.assesses', ['knowledge', 'application'] as const);
  if (v.categories !== undefined && c.array(v.categories, '$.categories', 1, 3, (x, p) => c.oneOf(x, p, ['calculation', 'market_event', 'risk_misconception'] as const))) c.unique(v.categories, '$.categories', 'categories');
  c.string(v.prompt, '$.prompt', 10, 2_000);
  if (v.hints !== undefined) c.array(v.hints, '$.hints', 1, 3, (h, p) => c.string(h, p, 10, 300));
  c.string(v.explanation, '$.explanation', 15, 2_000);
  c.oneOf(v.reviewStatus, '$.reviewStatus', ['draft', 'technical_review', 'approved'] as const);
  if (v.type === 'single_select' || v.type === 'multi_select') {
    const options = c.array(v.options, '$.options', 2, 6, (o, p) => {
      if (!c.object(o, p, ['id', 'text'])) return;
      c.string((o as Obj).id, `${p}.id`, 1, 3);
      c.string((o as Obj).text, `${p}.text`, 1, 600);
    });
    c.array(v.correctIds, '$.correctIds', 1, 6, (x, p) => c.string(x, p, 1, 3));
    if (options && c.problems.length === 0) {
      const opts = v.options as QuestionOption[];
      const ids = opts.map((o) => o.id);
      const correct = v.correctIds as string[];
      c.unique(ids, '$.options', 'option ids');
      // Texts that differ only in case, spacing or punctuation count as duplicates (TASK-5.7.3).
      c.unique(opts.map((o) => optionKey(o.text)), '$.options', 'option texts');
      c.unique(correct, '$.correctIds', 'answer ids');
      correct.forEach((id, i) => !ids.includes(id) && c.fail(`$.correctIds[${i}]`, `"${id}" is not an option id`));
      if (v.type === 'single_select' && correct.length !== 1) c.fail('$.correctIds', 'single_select needs exactly 1 correct id');
      if (v.type === 'multi_select' && correct.length === ids.length) c.fail('$.correctIds', 'multi_select needs at least one wrong option');
    }
  }
  if (v.type === 'numeric' && c.object(v.answer, '$.answer', ['value', 'tolerance', 'unit'], ['relativeTolerance'])) {
    const a = v.answer as Obj;
    if (typeof a.value !== 'number' || !Number.isFinite(a.value) || Math.abs(a.value) > 1e12) c.fail('$.answer.value', 'expected a finite number');
    if (typeof a.tolerance !== 'number' || !Number.isFinite(a.tolerance) || a.tolerance < 0 || a.tolerance > 1e6) c.fail('$.answer.tolerance', 'expected a number from 0 to 1000000');
    if (a.relativeTolerance !== undefined && (typeof a.relativeTolerance !== 'number' || !Number.isFinite(a.relativeTolerance) || a.relativeTolerance <= 0 || a.relativeTolerance > 0.5)) c.fail('$.answer.relativeTolerance', 'expected a fraction above 0 and at most 0.5');
    c.string(a.unit, '$.answer.unit', 1, 20, /^[a-z%][a-z ]*$/);
  }
  if (v.type === 'action' && c.object(v.action, '$.action', ['book', 'expect'])) {
    const a = v.action as Obj;
    const level = (l: unknown, p: string) => {
      if (c.object(l, p, ['priceTicks', 'quantity'])) {
        c.int((l as Obj).priceTicks, `${p}.priceTicks`, 1, 100_000_000);
        c.int((l as Obj).quantity, `${p}.quantity`, 1, 1_000_000);
      }
    };
    if (c.object(a.book, '$.action.book', ['bids', 'asks'])) {
      const book = a.book as Obj;
      c.array(book.bids, '$.action.book.bids', 1, 5, level);
      c.array(book.asks, '$.action.book.asks', 1, 5, level);
    }
    if (c.object(a.expect, '$.action.expect', ['kind', 'side', 'minQuantity', 'maxQuantity'], ['minPriceTicks', 'maxPriceTicks'])) {
      const e = a.expect as Obj;
      c.oneOf(e.kind, '$.action.expect.kind', ['place_limit', 'place_market'] as const);
      c.oneOf(e.side, '$.action.expect.side', ['buy', 'sell'] as const);
      c.int(e.minQuantity, '$.action.expect.minQuantity', 1, 1_000_000);
      c.int(e.maxQuantity, '$.action.expect.maxQuantity', 1, 1_000_000);
      if (e.minPriceTicks !== undefined) c.int(e.minPriceTicks, '$.action.expect.minPriceTicks', 1, 100_000_000);
      if (e.maxPriceTicks !== undefined) c.int(e.maxPriceTicks, '$.action.expect.maxPriceTicks', 1, 100_000_000);
    }
    if (c.problems.length === 0) {
      const { bids, asks } = a.book as { bids: BookLevel[]; asks: BookLevel[] };
      const e = a.expect as unknown as ExpectedOrder;
      bids.forEach((b, i) => i > 0 && b.priceTicks >= (bids[i - 1] as BookLevel).priceTicks && c.fail(`$.action.book.bids[${i}]`, 'bids must fall strictly from best to worst'));
      asks.forEach((x, i) => i > 0 && x.priceTicks <= (asks[i - 1] as BookLevel).priceTicks && c.fail(`$.action.book.asks[${i}]`, 'asks must rise strictly from best to worst'));
      if ((bids[0] as BookLevel).priceTicks >= (asks[0] as BookLevel).priceTicks) c.fail('$.action.book', 'the best bid must be below the best ask');
      if (e.minQuantity > e.maxQuantity) c.fail('$.action.expect', 'minQuantity is above maxQuantity: no answer can be correct');
      if (e.kind === 'place_limit') {
        if (e.minPriceTicks === undefined || e.maxPriceTicks === undefined) c.fail('$.action.expect', 'a limit order answer needs minPriceTicks and maxPriceTicks');
        else if (e.minPriceTicks > e.maxPriceTicks) c.fail('$.action.expect', 'minPriceTicks is above maxPriceTicks: no answer can be correct');
      } else if (e.minPriceTicks !== undefined || e.maxPriceTicks !== undefined) c.fail('$.action.expect', 'a market order answer has no price range');
    }
  }
  if (c.problems.length > 0) return c.done(value);
  return c.done({ ...v, hints: v.hints ?? [], categories: v.categories ?? [] });
}
