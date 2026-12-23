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
import { QuizSession } from './QuizSession';
import { quizzesOf, type Quiz } from './quizzes';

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
      <p>Knowledge quizzes, one per academy level, graded the same way every time. Scores stay in this browser.</p>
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
    </>
  );
}

function QuizPage({ quiz, store = appProgress() }: { readonly quiz: Quiz; readonly store?: ProgressStore | undefined }) {
  useProgress(store);
  const view = useMemo(() => ({ id: quiz.id, title: quiz.title, channels: quiz.questions.map(channelFor) }), [quiz]);
  return <QuizSession quiz={view} store={store} />;
}

export function examsScreen(content: Validated<Academy> = SHIPPED_ACADEMY, store?: ProgressStore): ExamScreen {
  if (!content.ok) return { heading: 'Exams', body: <ContentProblems problems={content.problems} /> };
  return { heading: 'Exams', body: <ExamsIndex academy={content.value} store={store} /> };
}

export function examScreen(examId: string, content: Validated<Academy> = SHIPPED_ACADEMY, store?: ProgressStore): ExamScreen {
  if (!content.ok) return { heading: 'Exam session', body: <ContentProblems problems={content.problems} /> };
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
