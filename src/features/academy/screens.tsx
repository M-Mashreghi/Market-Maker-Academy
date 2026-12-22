import type { ReactNode } from 'react';
import { hrefFor } from '../../app/routes';
import { SHIPPED_ACADEMY } from '../../content/content';
import type { Academy } from '../../content/academy';
import type { Validated } from '../../content/schema';
import { Feedback } from '../../shared/ui';
import { AcademyIndex } from './AcademyIndex';
import { LessonPage } from './LessonPage';
import { ProgressScreen } from '../progress/ProgressScreen';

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
  return { heading: 'Academy', body: <AcademyIndex academy={content.value} /> };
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
  return { heading: lesson.title, body: <LessonPage key={lesson.id} academy={content.value} lesson={lesson} /> };
}

export function progressScreen(content: Validated<Academy> = SHIPPED_ACADEMY): AcademyScreen {
  if (!content.ok) return { heading: 'My progress', body: <ContentProblems problems={content.problems} /> };
  return { heading: 'My progress', body: <ProgressScreen academy={content.value} /> };
}
