import { hrefFor } from '../../app/routes';
import { Panel } from '../../shared/ui';
import { clockText } from '../market/series';
import type { Diagnosis } from './diagnostics';

/** Rule-based patterns with their evidence, a lesson, and what they do not show (TASK-6.4). */
export function DiagnosesPanel({ diagnoses }: { readonly diagnoses: readonly Diagnosis[] }) {
  return (
    <Panel title="Patterns in your run">
      {diagnoses.length === 0 ? (
        <p>None of the four checks (long-held position, refused orders, far-away prices, prices moving against your fills) found a pattern in this run, or there was not enough data to tell.</p>
      ) : (
        <>
          <p className="muted">Each pattern comes from a fixed rule applied to your own orders and fills and the public price. A pattern goes together with a result; it does not prove the cause.</p>
          {diagnoses.map((d) => (
            <section key={d.id} className="diagnosis" aria-labelledby={`diagnosis-${d.id}`}>
              <h3 id={`diagnosis-${d.id}`}>{d.title}</h3>
              <p>{d.text}</p>
              <h4>Evidence</h4>
              <ul>
                {d.evidence.map((e) => (
                  <li key={`${e.atMs}-${e.text}`}>
                    <time>{clockText(e.atMs)}</time>: {e.text}
                  </li>
                ))}
              </ul>
              <p className="muted">{d.caveat}</p>
              <p>
                <a href={hrefFor('lesson', { lessonId: d.lessonId })}>Read the lesson: {d.lessonTitle}</a>
              </p>
            </section>
          ))}
        </>
      )}
    </Panel>
  );
}
