/**
 * The academy as one validated, cross-checked object (TASK-3.1.1). Content
 * files are passed in as raw values; nothing is shown unless every file is
 * valid and every reference resolves. Problems name the file and the path.
 */
import { validateCourse, validateGlossary, validateLesson, validateQuestion, linkedTerms, type Course, type Glossary, type GlossaryTerm, type Lesson, type Question, type Validated } from './schema';

const ALL_LABS: ReadonlySet<string> = new Set(['quote_spread', 'order_trace', 'expected_value', 'market_sandbox']);

export interface Academy {
  readonly course: Course;
  readonly glossary: Glossary;
  /** Lessons in course order. */
  readonly lessons: readonly Lesson[];
  readonly questions: ReadonlyMap<string, Question>;
}

export interface RawContent {
  readonly course: unknown;
  readonly glossary: unknown;
  /** File name -> parsed JSON. */
  readonly lessons: Readonly<Record<string, unknown>>;
  readonly questions: Readonly<Record<string, unknown>>;
}

export function buildAcademy(raw: RawContent, knownScenarioIds: ReadonlySet<string>, implementedLabs: ReadonlySet<string> = ALL_LABS): Validated<Academy> {
  const problems: string[] = [];
  const take = <T>(file: string, result: Validated<T>): T | null => {
    if (result.ok) return result.value;
    problems.push(...result.problems.map((p) => `${file}: ${p}`));
    return null;
  };
  const course = take('course', validateCourse(raw.course));
  const glossary = take('glossary', validateGlossary(raw.glossary));
  const lessons = Object.entries(raw.lessons).flatMap(([file, v]) => {
    const l = take(file, validateLesson(v));
    return l === null ? [] : [[file, l] as const];
  });
  const questions = Object.entries(raw.questions).flatMap(([file, v]) => {
    const q = take(file, validateQuestion(v));
    return q === null ? [] : [[file, q] as const];
  });
  if (problems.length > 0 || course === null || glossary === null) return { ok: false, problems };

  const byId = new Map<string, Lesson>();
  for (const [file, l] of lessons) {
    if (byId.has(l.id)) problems.push(`${file}: duplicate lesson id ${l.id}`);
    byId.set(l.id, l);
  }
  const questionById = new Map<string, Question>();
  for (const [file, q] of questions) {
    if (questionById.has(q.id)) problems.push(`${file}: duplicate question id ${q.id}`);
    questionById.set(q.id, q);
    if (!byId.has(q.lessonId)) problems.push(`${file}: lessonId ${q.lessonId} does not match any lesson`);
  }
  const terms = new Set(glossary.terms.map((t) => t.id));
  const order = course.levels.flatMap((lv) => lv.lessonIds);
  for (const level of course.levels) {
    for (const id of level.lessonIds) {
      const l = byId.get(id);
      if (l === undefined) problems.push(`course: level ${level.level} lists missing lesson ${id}`);
      else if (l.level !== level.level) problems.push(`course: lesson ${id} is level ${l.level} but listed under level ${level.level}`);
    }
  }
  for (const [file, l] of lessons) {
    if (!order.includes(l.id)) problems.push(`${file}: lesson ${l.id} is not listed in the course`);
    for (const pre of l.prerequisites) {
      if (!byId.has(pre)) problems.push(`${file}: prerequisite ${pre} does not exist`);
      else if (order.indexOf(pre) >= order.indexOf(l.id)) problems.push(`${file}: prerequisite ${pre} comes after ${l.id} in the course order`);
    }
    for (const t of l.glossaryTerms) if (!terms.has(t)) problems.push(`${file}: glossary term ${t} does not exist`);
    for (const b of l.blocks) for (const t of linkedTerms(b.text)) if (!terms.has(t)) problems.push(`${file}: text links to unknown term ${t}`);
    for (const qid of l.checkQuestionIds) {
      const q = questionById.get(qid);
      if (q === undefined) problems.push(`${file}: check question ${qid} does not exist`);
      else if (q.lessonId !== l.id) problems.push(`${file}: question ${qid} belongs to lesson ${q.lessonId}`);
    }
    const scenarios = [l.practice.scenarioId, ...l.blocks.flatMap((b) => (b.kind === 'lab' && b.params.scenarioId !== undefined ? [b.params.scenarioId] : []))];
    for (const b of l.blocks) if (b.kind === 'lab' && !implementedLabs.has(b.lab)) problems.push(`${file}: the ${b.lab} lab is not available in this version`);
    for (const s of scenarios) if (!knownScenarioIds.has(s)) problems.push(`${file}: scenario ${s} is not playable in this version`);
  }
  for (const [i, t] of glossary.terms.entries()) for (const linked of linkedTerms(t.definition)) if (!terms.has(linked)) problems.push(`glossary: $.terms[${i}] links to unknown term ${linked}`);
  if (problems.length > 0) return { ok: false, problems };
  const ordered = order.map((id) => byId.get(id) as Lesson);
  return { ok: true, value: Object.freeze({ course, glossary, lessons: Object.freeze(ordered), questions: questionById }) };
}

export function findTerm(academy: Academy, id: string): GlossaryTerm | undefined {
  return academy.glossary.terms.find((t) => t.id === id);
}

/** Lessons before and after one lesson in course order. */
export function neighbors(academy: Academy, lessonId: string): { readonly previous: Lesson | null; readonly next: Lesson | null } {
  const i = academy.lessons.findIndex((l) => l.id === lessonId);
  return { previous: i > 0 ? (academy.lessons[i - 1] ?? null) : null, next: i >= 0 ? (academy.lessons[i + 1] ?? null) : null };
}
