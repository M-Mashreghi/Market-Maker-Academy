import { useRef, useSyncExternalStore } from 'react';
import { hrefFor } from '../../app/routes';
import { neighbors, type Academy } from '../../content/academy';
import { appProgress, statusOf, STATUS_LABEL, type ProgressStore } from '../../content/progress';
import type { Lesson } from '../../content/schema';
import { modeForScenario } from '../play/modes';
import { newSeed, runIdFor } from '../play/runSetup';
import { Button } from '../../shared/ui';
import { CheckQuestion, channelFor } from './CheckQuestion';
import { LessonView, sectionCount } from './LessonView';
import { useReadingProgress, type ObserverFactory } from './useReadingProgress';

const browserRandomBytes = (length: number) => crypto.getRandomValues(new Uint8Array(length));

export interface LessonPageProps {
  readonly academy: Academy;
  readonly lesson: Lesson;
  readonly store?: ProgressStore;
  readonly observerFactory?: ObserverFactory | null;
  readonly randomBytes?: (length: number) => Uint8Array;
}

/**
 * A lesson with its surroundings (TASK-3.1.3): prerequisites (advice, never a
 * lock), reading progress, the practice game and previous/next lessons.
 */
export function LessonPage({ academy, lesson, store = appProgress(), observerFactory, randomBytes = browserRandomBytes }: LessonPageProps) {
  const ref = useRef<HTMLElement>(null);
  useReadingProgress(ref, lesson.id, store, observerFactory);
  useSyncExternalStore(store.subscribe, store.version);
  const progress = store.get(lesson.id);
  const total = sectionCount(lesson);
  const read = progress?.sectionCount === total ? progress.seen.length : 0;
  const questions = lesson.checkQuestionIds.flatMap((id) => academy.questions.get(id) ?? []);
  const { previous, next } = neighbors(academy, lesson.id);
  const unread = lesson.prerequisites.filter((id) => statusOf(store.get(id)) !== 'read');
  const mode = modeForScenario(lesson.practice.scenarioId);
  const practice = () => {
    if (mode !== undefined) window.location.hash = hrefFor('play-run', { runId: runIdFor(mode.id, newSeed(randomBytes)) });
  };
  const titleOf = (id: string) => academy.lessons.find((l) => l.id === id)?.title ?? id;

  const before = (
    <>
      {lesson.prerequisites.length > 0 && (
        <aside className="lesson-prerequisites" aria-label="Before this lesson">
          <p>
            <strong>Before this lesson:</strong>{' '}
            {lesson.prerequisites.map((id, i) => (
              <span key={id}>
                {i > 0 && ', '}
                <a href={hrefFor('lesson', { lessonId: id })}>{titleOf(id)}</a> ({STATUS_LABEL[statusOf(store.get(id))].toLowerCase()})
              </span>
            ))}
            .{unread.length > 0 && ' You can read this lesson anyway.'}
          </p>
        </aside>
      )}
      <p className="lesson-progress">
        <label>
          Reading progress{' '}
          <progress max={total} value={read}>
            {read} of {total}
          </progress>
        </label>{' '}
        <span role="status">
          {read} of {total} sections read{progress?.completed && read < total ? ' (you finished an earlier version of this lesson)' : ''}
        </span>
      </p>
    </>
  );

  const after = (
    <>
      {questions.length > 0 && (
        <section aria-labelledby={`${lesson.id}-check`}>
          <h2 id={`${lesson.id}-check`}>Check your understanding</h2>
          {questions.map((q) => (
            <CheckQuestion key={q.id} channel={channelFor(q)} store={store} />
          ))}
        </section>
      )}
      <section aria-labelledby={`${lesson.id}-practice`}>
        <h2 id={`${lesson.id}-practice`}>Practice</h2>
        <p>{lesson.practice.text}</p>
        {mode !== undefined && <Button onClick={practice}>Play {mode.title}</Button>}
      </section>
      <nav className="lesson-nav" aria-label="Lessons">
        <ul>
          {previous !== null && (
            <li>
              <a href={hrefFor('lesson', { lessonId: previous.id })} rel="prev">
                Previous: {previous.title}
              </a>
            </li>
          )}
          <li>
            <a href={hrefFor('learn')}>All lessons</a>
          </li>
          {next !== null && (
            <li>
              <a href={hrefFor('lesson', { lessonId: next.id })} rel="next">
                Next: {next.title}
              </a>
            </li>
          )}
        </ul>
      </nav>
    </>
  );

  return <LessonView ref={ref} academy={academy} lesson={lesson} before={before} after={after} />;
}
