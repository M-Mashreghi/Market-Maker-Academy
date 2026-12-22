import { useSyncExternalStore } from 'react';
import { hrefFor } from '../../app/routes';
import type { Academy } from '../../content/academy';
import { recommendNext } from '../../content/learning';
import { appProgress, statusOf, STATUS_LABEL, type ProgressStore } from '../../content/progress';

/** Levels, lessons with their reading status, and the glossary (TASK-3.1.3). */
export function AcademyIndex({ academy, store = appProgress() }: { readonly academy: Academy; readonly store?: ProgressStore }) {
  useSyncExternalStore(store.subscribe, store.version);
  const next = recommendNext(academy, store);
  return (
    <>
      <p>Eight levels, from what a bid and an ask are to quantitative quoting models. Lessons work offline; nothing is sent anywhere.</p>
      {next === null ? (
        <p>You have read every lesson. Practise in the games, or reread any lesson below.</p>
      ) : (
        <p className="academy-next">
          {next.reason === 'continue' ? 'Continue reading: ' : next.reason === 'start' ? 'Start here: ' : 'Next lesson for you: '}
          <a href={hrefFor('lesson', { lessonId: next.lesson.id })}>{next.lesson.title}</a>
        </p>
      )}
      <p className="muted">
        Your progress is kept only in this browser. <a href={hrefFor('stats')}>See, export or reset it</a>.
      </p>
      {academy.course.levels.map((level) => (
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
                const lesson = academy.lessons.find((l) => l.id === id);
                return lesson === undefined ? null : (
                  <li key={id}>
                    <a href={hrefFor('lesson', { lessonId: id })}>{lesson.title}</a>{' '}
                    <span className="muted">
                      ({lesson.estimatedMinutes} min, {STATUS_LABEL[statusOf(store.get(id))].toLowerCase()})
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      ))}
      <section aria-labelledby="glossary">
        <h2 id="glossary">Glossary</h2>
        <dl className="glossary">
          {[...academy.glossary.terms]
            .sort((a, b) => a.term.localeCompare(b.term, 'en'))
            .map((t) => (
              <div key={t.id} id={`term-${t.id}`}>
                <dt>{t.term}</dt>
                <dd>{t.definition.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_m, id: string, label?: string) => label ?? id)}</dd>
              </div>
            ))}
        </dl>
      </section>
    </>
  );
}
