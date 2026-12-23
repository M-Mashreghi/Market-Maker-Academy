import { useMemo, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { hrefFor } from '../../app/routes';
import type { Academy } from '../../content/academy';
import { SHIPPED_ACADEMY } from '../../content/content';
import { appProgress, type ProgressStore } from '../../content/progress';
import type { Validated } from '../../content/schema';
import { Feedback } from '../../shared/ui';
import { channelFor } from '../academy/CheckQuestion';
import { ContentProblems } from '../academy/screens';
import { clockText } from '../market/series';
import { DecisionExamSession } from './DecisionExamSession';
import { DECISION_EXAMS, examMode, type DecisionExam } from './decisionExams';
import { QuizSession } from './QuizSession';
import { quizVariant, quizzesOf, type Quiz } from './quizzes';

export interface ExamScreen {
  readonly heading: string;
  readonly body: ReactNode;
}

function useProgress(store: ProgressStore): void {
  useSyncExternalStore(store.subscribe, store.version);
}

export function ExamsIndex({ academy, store = appProgress() }: { readonly academy: Academy; readonly store?: ProgressStore | undefined }) {
  useProgress(store);
  const quizzes = quizzesOf(academy);
  return (
    <>
      <p>Knowledge quizzes, one per academy level, and timed decision exams on a fixed market, graded the same way every time. Scores stay in this browser and are not certificates. Answers ship inside the app, so they are not hidden from anyone who reads its code.</p>
      <table className="skills-table">
        <caption>Knowledge quizzes</caption>
        <thead>
          <tr>
            <th scope="col">Quiz</th>
            <th scope="col">Questions</th>
            <th scope="col">Your best</th>
          </tr>
        </thead>
        <tbody>
          {quizzes.map((q) => {
            const past = store.quizOf(q.id);
            return (
              <tr key={q.id}>
                <th scope="row">
                  <a href={hrefFor('exam', { examId: q.id })}>{q.title}</a>
                </th>
                <td>{q.questions.length}</td>
                <td>{past === null ? 'No attempts yet' : `${past.bestPercent}% (${past.attempts} ${past.attempts === 1 ? 'attempt' : 'attempts'})`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <table className="skills-table">
        <caption>Timed decision exams</caption>
        <thead>
          <tr>
            <th scope="col">Exam</th>
            <th scope="col">Market time</th>
            <th scope="col">Your best</th>
          </tr>
        </thead>
        <tbody>
          {DECISION_EXAMS.map((e) => {
            const past = store.quizOf(e.id);
            return (
              <tr key={e.id}>
                <th scope="row">
                  <a href={hrefFor('exam', { examId: e.id })}>{e.title}</a>
                </th>
                <td>{clockText(examMode(e).scenario.durationVirtualSec * 1_000)}</td>
                <td>{past === null ? 'No attempts yet' : `${past.bestPercent} of 100 (${past.attempts} ${past.attempts === 1 ? 'attempt' : 'attempts'})`}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function QuizPage({ quiz, store = appProgress() }: { readonly quiz: Quiz; readonly store?: ProgressStore | undefined }) {
  useProgress(store);
  // The first attempt uses the authored order; each later attempt a reproducible shuffled variant.
  const variant = store.quizOf(quiz.id)?.attempts ?? 0;
  const view = useMemo(() => {
    const v = quizVariant(quiz, variant);
    return { id: quiz.id, title: quiz.title, variant, channels: v.questions.map(channelFor) };
    // A new variant is chosen when the page opens, not mid-attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quiz]);
  return <QuizSession quiz={view} store={store} />;
}

function DecisionPage({ exam, store = appProgress() }: { readonly exam: DecisionExam; readonly store?: ProgressStore | undefined }) {
  useProgress(store);
  return <DecisionExamSession exam={exam} store={store} />;
}

export function examsScreen(content: Validated<Academy> = SHIPPED_ACADEMY, store?: ProgressStore): ExamScreen {
  if (!content.ok) return { heading: 'Exams', body: <ContentProblems problems={content.problems} /> };
  return { heading: 'Exams', body: <ExamsIndex academy={content.value} store={store} /> };
}

export function examScreen(examId: string, content: Validated<Academy> = SHIPPED_ACADEMY, store?: ProgressStore): ExamScreen {
  if (!content.ok) return { heading: 'Exam session', body: <ContentProblems problems={content.problems} /> };
  const decision = DECISION_EXAMS.find((e) => e.id === examId);
  if (decision !== undefined) return { heading: decision.title, body: <DecisionPage key={decision.id} exam={decision} store={store} /> };
  const quiz = quizzesOf(content.value).find((q) => q.id === examId);
  if (quiz === undefined) {
    return {
      heading: 'Exam session',
      body: (
        <>
          <Feedback tone="warning">
            There is no exam <code>{examId}</code>.
          </Feedback>
          <p>
            <a href={hrefFor('exams')}>Go to Exams</a>
          </p>
        </>
      ),
    };
  }
  return { heading: quiz.title, body: <QuizPage key={quiz.id} quiz={quiz} store={store} /> };
}
