import { useState, useSyncExternalStore } from 'react';
import { hrefFor } from '../../app/routes';
import type { Academy } from '../../content/academy';
import { recommendNext, skillLabel, skillSummaries } from '../../content/learning';
import { masteryText, MIN_ITEMS, MIN_WEIGHT, reviewSuggestions, skillMastery } from '../../content/mastery';
import { DECISION_EXAMS } from '../exams/decisionExams';
import { appProgress, statusOf, type ProgressStore, type StorageState } from '../../content/progress';
import { Button, Feedback } from '../../shared/ui';
import type { RunStore } from '../runs/runStore';
import { HistoryPanel } from '../history/HistoryPanel';
import { BackupPanel } from '../backup/BackupPanel';
import type { HistoryStore } from '../history/historyStore';
import { SavedRunsPanel } from '../runs/SavedRunsPanel';

const STORAGE_TEXT: Readonly<Record<StorageState, { tone: 'info' | 'warning'; text: string }>> = {
  loading: { tone: 'info', text: 'Loading your saved progress from this browser.' },
  saved: { tone: 'info', text: 'Your progress is saved in this browser (IndexedDB) and survives reloads. It is never sent anywhere: there is no account and no server.' },
  memory: { tone: 'warning', text: 'This browser does not allow saving (for example in a private window), so your progress lasts only until this tab closes. Nothing is sent anywhere.' },
  unreadable: {
    tone: 'warning',
    text: 'Saved progress in this browser could not be read: it is damaged or was written by a newer version of the app. It was left untouched, and new progress is kept only for this tab. Reset deletes the saved record.',
  },
};

/** Export as a file the reader saves; no upload, no network. */
function download(store: ProgressStore): void {
  const blob = new Blob([JSON.stringify(store.snapshot(), null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'market-maker-academy-progress.json';
  a.click();
  URL.revokeObjectURL(url);
}

/** Lessons, skills, storage notice, export and reset (TASK-3.6.3). */
export function ProgressScreen({ academy, store = appProgress(), save = download, runs, history }: { readonly academy: Academy; readonly store?: ProgressStore; readonly save?: (store: ProgressStore) => void; readonly runs?: RunStore; readonly history?: HistoryStore }) {
  useSyncExternalStore(store.subscribe, store.version);
  const [confirming, setConfirming] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const read = academy.lessons.filter((l) => statusOf(store.get(l.id)) === 'read').length;
  const next = recommendNext(academy, store);
  const mastery = skillMastery(academy, store, DECISION_EXAMS);
  const review = reviewSuggestions(academy, mastery);
  const storage = STORAGE_TEXT[store.storage()];
  const reset = async () => {
    await store.reset();
    setConfirming(false);
    setNotice('Your learning progress was deleted from this browser.');
  };
  return (
    <>
      <Feedback tone={storage.tone}>{storage.text}</Feedback>
      <section aria-labelledby="progress-lessons">
        <h2 id="progress-lessons">Lessons</h2>
        <p>
          {read} of {academy.lessons.length} lessons read.{' '}
          {next !== null && (
            <>
              Next: <a href={hrefFor('lesson', { lessonId: next.lesson.id })}>{next.lesson.title}</a>.
            </>
          )}
        </p>
      </section>
      <section aria-labelledby="progress-skills">
        <h2 id="progress-skills">Skills</h2>
        {/* Scrolls sideways on narrow screens instead of widening the page; focusable so keyboard users can scroll it. */}
        <div className="table-scroll table-scroll--full" tabIndex={0} role="group" aria-label="Skills table, scrolls sideways on narrow screens">
        <table className="skills-table">
          <caption className="visually-hidden">Lessons read, check questions answered and mastery, per skill</caption>
          <thead>
            <tr>
              <th scope="col">Skill</th>
              <th scope="col">Lessons read</th>
              <th scope="col">Check questions correct</th>
              <th scope="col">Mastery</th>
            </tr>
          </thead>
          <tbody>
            {skillSummaries(academy, store).map((s) => {
              const m = mastery.find((x) => x.tag === s.tag);
              return (
                <tr key={s.tag}>
                  <th scope="row">{skillLabel(s.tag)}</th>
                  <td>
                    {s.lessonsRead} of {s.lessons}
                  </td>
                  <td>
                    {s.questionsCorrect} of {s.questions}
                    {s.questionsTried > s.questionsCorrect ? ` (${s.questionsTried - s.questionsCorrect} tried, not yet correct)` : ''}
                  </td>
                  <td>{m === undefined ? '' : masteryText(m)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>
        <p className="muted">
          Mastery weighs each check question by difficulty (1 to 3) and each timed exam by 3, using your last answer or score. A level is shown only after at least {MIN_ITEMS} items with a weight of {MIN_WEIGHT}: 80% or more is
          mastered, 50% or more developing, below that needs review. This describes practice in this browser; it is not a grade or a certificate.
        </p>
      </section>
      <section aria-labelledby="progress-review">
        <h2 id="progress-review">Review next</h2>
        {review.length === 0 ? (
          <p>{mastery.some((m) => m.status === 'needs_review' || m.status === 'developing') ? 'No lesson to review: your last answers in your weaker skills were right.' : 'Nothing to review yet. Answer check questions or take a quiz to find your weaker skills.'}</p>
        ) : (
          <ul>
            {review.map((r) => (
              <li key={r.lesson.id}>
                <a href={hrefFor('lesson', { lessonId: r.lesson.id })}>{r.lesson.title}</a>: {r.reason}
              </li>
            ))}
          </ul>
        )}
      </section>
      {history === undefined ? <HistoryPanel /> : <HistoryPanel history={history} />}
      {runs === undefined ? <SavedRunsPanel /> : <SavedRunsPanel store={runs} />}
      <section aria-labelledby="progress-data">
        <h2 id="progress-data">Your learning data</h2>
        <p>Progress is a small record of the lesson sections you read and your answers to check questions. Export it to keep a copy, or reset to delete it.</p>
        <p className="lab-inputs">
          <Button variant="secondary" onClick={() => save(store)}>
            Export progress (JSON)
          </Button>
          {!confirming && (
            <Button variant="secondary" onClick={() => setConfirming(true)}>
              Reset progress
            </Button>
          )}
        </p>
        {confirming && (
          <div role="alertdialog" aria-labelledby="reset-q" className="reset-confirm">
            <p id="reset-q">Delete all lesson progress and answers saved in this browser? This cannot be undone.</p>
            <p className="lab-inputs">
              <Button onClick={() => void reset()}>Yes, delete my progress</Button>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </p>
          </div>
        )}
        <div role="status">{notice}</div>
      </section>
      <BackupPanel progress={store} {...(history === undefined ? {} : { history })} {...(runs === undefined ? {} : { runs })} />
    </>
  );
}
