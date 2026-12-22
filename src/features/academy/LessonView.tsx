import { forwardRef, type ReactNode } from 'react';
import { findTerm, type Academy } from '../../content/academy';
import { Markup, type TermRenderer } from '../../content/markup';
import type { Lesson, LessonBlock } from '../../content/schema';
import { GlossaryTerm } from './GlossaryTerm';
import { LabBlock } from './labs/LabBlock';

const DEFAULT_TITLE: Record<LessonBlock['kind'], string> = {
  introduction: 'Introduction',
  explanation: 'Explanation',
  worked_example: 'Worked example',
  warning: 'Watch out',
  formula: 'Formula',
  lab: 'Try it',
};

export function blockTitle(block: LessonBlock): string {
  return block.title ?? DEFAULT_TITLE[block.kind];
}

function Block({ block, renderTerm }: { readonly block: LessonBlock; readonly renderTerm: TermRenderer }) {
  const body: ReactNode = <Markup text={block.text} renderTerm={renderTerm} />;
  switch (block.kind) {
    case 'formula':
      return (
        <>
          <p className="formula">
            <code>{block.expression}</code>
          </p>
          <dl className="formula-variables">
            {block.variables.map((v) => (
              <div key={v.symbol}>
                <dt>
                  <code>{v.symbol}</code>
                </dt>
                <dd>
                  {v.meaning} ({v.unit})
                </dd>
              </div>
            ))}
          </dl>
          {body}
        </>
      );
    case 'lab':
      return (
        <>
          {body}
          <LabBlock lab={block.lab} params={block.params} />
        </>
      );
    case 'warning':
      return <div className="lesson-warning">{body}</div>;
    default:
      return body;
  }
}

/**
 * Generic lesson renderer (TASK-3.1.2): any valid lesson file renders through
 * this one component. Each block is a section with its own h2.
 */
export interface LessonViewProps {
  readonly academy: Academy;
  readonly lesson: Lesson;
  readonly before?: ReactNode;
  readonly after?: ReactNode;
}

/** Number of sections a lesson renders: the objectives plus one per block. */
export const sectionCount = (lesson: Lesson) => lesson.blocks.length + 1;

export const LessonView = forwardRef<HTMLElement, LessonViewProps>(function LessonView({ academy, lesson, before, after }, ref) {
  const renderTerm: TermRenderer = (termId, label) => {
    const term = findTerm(academy, termId);
    return term === undefined ? label : <GlossaryTerm term={term} label={label} />;
  };
  return (
    <article className="lesson" aria-label={lesson.title} ref={ref}>
      <p className="lesson-meta">
        Level {lesson.level} · about {lesson.estimatedMinutes} minutes
      </p>
      <p>{lesson.summary}</p>
      {before}
      <section aria-labelledby={`${lesson.id}-objectives`} data-section-index={0}>
        <h2 id={`${lesson.id}-objectives`}>You will learn to</h2>
        <ul>
          {lesson.learningObjectives.map((o) => (
            <li key={o}>{o}</li>
          ))}
        </ul>
      </section>
      {lesson.blocks.map((block, i) => (
        <section key={i} className={`lesson-block lesson-block--${block.kind}`} aria-labelledby={`${lesson.id}-b${i}`} data-section-index={i + 1}>
          <h2 id={`${lesson.id}-b${i}`}>{blockTitle(block)}</h2>
          <Block block={block} renderTerm={renderTerm} />
        </section>
      ))}
      {after}
    </article>
  );
});
