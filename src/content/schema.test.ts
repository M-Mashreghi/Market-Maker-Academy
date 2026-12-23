import { describe, expect, it } from 'vitest';
import courseFile from '../../content/course-academy.json';
import glossaryFile from '../../content/glossary-terms.json';
import lessonFile from '../../content/lessons/lesson-L01.json';
import questionFile from '../../content/questions/question-Q001.json';
import question30 from '../../content/questions/question-Q030.json';
import htmlInText from '../../examples/invalid/lesson-L01-v2-html-in-text.json';
import crossedLab from '../../examples/invalid/lesson-L01-v2-crossed-lab.json';
import incompleteFormula from '../../examples/invalid/lesson-L01-v2-incomplete-formula.json';
import { buildAcademy, neighbors } from './academy';
import { SHIPPED_ACADEMY } from './content';
import { markupProblems, validateCourse, validateGlossary, validateLesson, validateQuestion, type Validated } from './schema';

const problems = (r: Validated<unknown>) => (r.ok ? [] : r.problems);
const lesson = () => structuredClone(lessonFile) as Record<string, unknown> & { blocks: Record<string, unknown>[] };
/** The shipped course cut down to L01, so these tests do not depend on how many lessons ship. */
const oneLessonCourse = () => ({ ...structuredClone(courseFile), levels: courseFile.levels.map((l) => ({ ...l, lessonIds: l.level === 1 ? ['L01'] : [] })) });
const raw = (overrides: Partial<Parameters<typeof buildAcademy>[0]> = {}) => ({ course: oneLessonCourse(), glossary: glossaryFile, lessons: { 'lesson-L01.json': lessonFile }, questions: { 'question-Q001.json': questionFile, 'question-Q030.json': question30 }, ...overrides });
const S01 = new Set(['S01']);

describe('content schema', () => {
  it('accepts the shipped course, glossary, lesson and question', () => {
    expect(problems(validateCourse(courseFile))).toEqual([]);
    expect(problems(validateGlossary(glossaryFile))).toEqual([]);
    expect(problems(validateLesson(lessonFile))).toEqual([]);
    expect(problems(validateQuestion(questionFile))).toEqual([]);
    expect(SHIPPED_ACADEMY.ok).toBe(true);
  });

  it('rejects the same invalid lessons as the offline validator', () => {
    expect(problems(validateLesson(htmlInText))).toContain('$.blocks[0].text: contains an HTML tag; lesson text is plain markup only');
    expect(problems(validateLesson(crossedLab))).toContain('$.blocks[4].params: bidTicks must be below askTicks');
    expect(problems(validateLesson(incompleteFormula))).toContain('$.blocks[3]: missing required property "expression"');
  });

  it('names every problem with a path and never throws on garbage', () => {
    for (const garbage of [null, 7, 'x', [], {}, { schemaVersion: 2 }]) expect(problems(validateLesson(garbage)).length).toBeGreaterThan(0);
    const l = lesson();
    l.schemaVersion = 1;
    l.level = 9;
    l.extra = true;
    l.blocks = l.blocks.filter((b) => b.kind !== 'lab');
    expect(problems(validateLesson(l))).toEqual(
      expect.arrayContaining([
        '$: unexpected property "extra"',
        '$.schemaVersion: this app reads lesson schema version 2, found 1',
        '$.level: expected an integer from 1 to 8, found 9',
        '$.blocks: a lesson needs at least one lab block (an interactive example)',
      ]),
    );
  });

  it('checks lab parameters per lab', () => {
    const l = lesson();
    l.blocks[4] = { ...l.blocks[4], params: { bidTicks: 1, askTicks: 2, seed: 'x' } };
    expect(problems(validateLesson(l))).toContain('$.blocks[4].params: unexpected property "seed"');
    l.blocks[4] = { kind: 'lab', lab: 'market_sandbox', text: 'Run it for a while.', params: { scenarioId: 'S01' } };
    expect(problems(validateLesson(l))).toEqual(expect.arrayContaining(['$.blocks[4].params: missing required property "seed"', '$.blocks[4].params: missing required property "runSeconds"']));
  });

  it('markup allows plain comparisons and term links but no HTML or links', () => {
    expect(markupProblems('bid < ask, **bold** and [[spread|the spread]]')).toEqual([]);
    expect(markupProblems('[see](x) or www.example.com')).toEqual(['contains a link; lessons may not link outside the app']);
    expect(markupProblems('a [[Bad Term]] link')).toEqual(['has a malformed [[term]] link']);
  });
});

describe('academy cross-checks', () => {
  it('resolves references and orders lessons by the course', () => {
    const a = buildAcademy(raw(), S01);
    if (!a.ok) throw new Error(a.problems.join('\n'));
    expect(a.value.lessons.map((l) => l.id)).toEqual(['L01']);
    expect(neighbors(a.value, 'L01')).toEqual({ previous: null, next: null });
  });

  it('refuses content whose references do not resolve', () => {
    const l = lesson();
    l.prerequisites = ['L02'];
    l.glossaryTerms = ['nope'];
    l.checkQuestionIds = ['Q999'];
    l.blocks[0] = { ...l.blocks[0], text: 'See [[unknown-term]] here.' };
    const a = buildAcademy(raw({ lessons: { 'lesson-L01.json': l } }), new Set());
    expect(problems(a)).toEqual(
      expect.arrayContaining([
        'lesson-L01.json: prerequisite L02 does not exist',
        'lesson-L01.json: glossary term nope does not exist',
        'lesson-L01.json: text links to unknown term unknown-term',
        'lesson-L01.json: check question Q999 does not exist',
        'lesson-L01.json: scenario S01 is not playable in this version',
      ]),
    );
  });

  it('refuses a lesson missing from the course and a course entry without a lesson', () => {
    const course = oneLessonCourse();
    course.levels[1]?.lessonIds.push('L04');
    const other = { ...lesson(), id: 'L02' };
    expect(problems(buildAcademy(raw({ course, lessons: { 'lesson-L01.json': lessonFile, 'lesson-L02.json': other } }), S01))).toEqual(
      expect.arrayContaining(['course: level 2 lists missing lesson L04', 'lesson-L02.json: lesson L02 is not listed in the course']),
    );
  });
});
