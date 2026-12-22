import type { ReactNode } from 'react';
import { hrefFor } from '../../app/routes';
import { SHIPPED_ACADEMY } from '../../content/content';
import type { Academy } from '../../content/academy';
import type { Validated } from '../../content/schema';
import { Feedback } from '../../shared/ui';
import { LessonView } from './LessonView';

export interface AcademyScreen {
  readonly heading: string;
  readonly body: ReactNode;
}

/** Shown instead of any lesson when a content file is invalid: content is never rendered unvalidated. */
export function ContentProblems({ problems }: { readonly problems: readonly string[] }) {
  return (
    <Feedback tone="error">
      The lesson files of this version failed validation, so no lesson is shown. Problems found:
      <ul>
        {problems.slice(0, 20).map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </Feedback>
  );
}

export function academyScreen(content: Validated<Academy> = SHIPPED_ACADEMY): AcademyScreen {
  if (!content.ok) return { heading: 'Academy', body: <ContentProblems problems={content.problems} /> };
  const { course } = content.value;
  return {
    heading: 'Academy',
    body: (
      <>
        <p>Eight levels, from what a bid and an ask are to quantitative quoting models. Lessons work offline; nothing is sent anywhere.</p>
        {course.levels.map((level) => (
          <section key={level.level} aria-labelledby={`level-${level.level}`}>
            <h2 id={`level-${level.level}`}>
              Level {level.level}: {level.title}
            </h2>
            <p>{level.summary}</p>
            {level.lessonIds.length === 0 ? (
              <p className="muted">No lessons published for this level yet.</p>
            ) : (
              <ol>
                {level.lessonIds.map((id) => {
                  const lesson = content.value.lessons.find((l) => l.id === id);
                  return lesson === undefined ? null : (
                    <li key={id}>
                      <a href={hrefFor('lesson', { lessonId: id })}>{lesson.title}</a> <span className="muted">({lesson.estimatedMinutes} min)</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        ))}
      </>
    ),
  };
}

export function lessonScreen(lessonId: string, content: Validated<Academy> = SHIPPED_ACADEMY): AcademyScreen {
  if (!content.ok) return { heading: 'Lesson', body: <ContentProblems problems={content.problems} /> };
  const lesson = content.value.lessons.find((l) => l.id === lessonId);
  if (lesson === undefined) {
    return {
      heading: 'Lesson not found',
      body: (
        <>
          <Feedback tone="warning">
            There is no lesson <code>{lessonId}</code>.
          </Feedback>
          <p>
            <a href={hrefFor('learn')}>Go to the Academy</a>
          </p>
        </>
      ),
    };
  }
  return { heading: lesson.title, body: <LessonView key={lesson.id} academy={content.value} lesson={lesson} /> };
}
