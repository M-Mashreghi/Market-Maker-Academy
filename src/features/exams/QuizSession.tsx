import { useEffect, useState } from "react";
import {
  describeResponse,
  type GradeResult,
  type QuestionResponse,
} from "../../content/grading";
import type { ProgressStore } from "../../content/progress";
import { hrefFor } from "../../app/routes";
import { Button, Feedback } from "../../shared/ui";
import {
  HintList,
  OptionFeedbackList,
  QuestionInput,
  type QuestionChannel,
} from "../academy/CheckQuestion";
import { percentOf } from "./quizzes";

/** Honest limit of a static app (TASK-5.7.5): there is no server to keep the key away from the browser. */
export const ANSWER_SECRECY =
  "The whole app runs in your browser, so the answers are part of the page's code. Anyone who looks can find them; these quizzes are for practice and are not protected against cheating.";

export interface QuizView {
  readonly id: string;
  readonly title: string;
  /** Channels only: the view never holds an answer key (TASK-5.1, 5.3.3). */
  readonly channels: readonly QuestionChannel[];
  /** 0 for the authored order; a later attempt gets a reproducible shuffled order (TASK-5.6.3). */
  readonly variant?: number;
}

type Phase = "intro" | "answering" | "confirm" | "review";

/**
 * A knowledge quiz (TASK-5.3): an entry screen with the rules, a question
 * navigator with progress, explicit submit confirmation, and a review that
 * shows solutions only after submission. No timer.
 */
export function QuizSession({
  quiz,
  store,
}: {
  readonly quiz: QuizView;
  readonly store: ProgressStore;
}) {
  const n = quiz.channels.length;
  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [responses, setResponses] = useState<
    readonly (QuestionResponse | null)[]
  >(() => quiz.channels.map(() => null));
  const [hints, setHints] = useState<readonly (readonly string[])[]>(() =>
    quiz.channels.map(() => []),
  );
  const [results, setResults] = useState<readonly GradeResult[] | null>(null);
  const [round, setRound] = useState(0);
  // Focus moves to the heading of whatever just appeared (question, confirmation, review).
  const [focus, setFocus] = useState<{
    readonly id: string;
    readonly key: number;
  } | null>(null);
  useEffect(() => {
    if (focus !== null) document.getElementById(focus.id)?.focus();
  }, [focus]);
  const moveFocus = (id = "quiz-question") =>
    setFocus((f) => ({ id, key: (f?.key ?? 0) + 1 }));

  const answered = responses.filter((r) => r !== null).length;
  const go = (i: number) => {
    setIndex(Math.max(0, Math.min(n - 1, i)));
    moveFocus();
  };
  const start = () => {
    setPhase("answering");
    moveFocus();
  };
  const submit = () => {
    const graded = quiz.channels.map((c, i) =>
      c.grade(responses[i] ?? null, hints[i]?.length ?? 0),
    );
    graded.forEach((g, i) => {
      if (responses[i] !== null)
        store.recordAttempt(g.attempt.questionId, g.attempt.correct);
    });
    const points = graded.reduce((sum, g) => sum + g.attempt.score, 0);
    store.recordQuiz(quiz.id, percentOf(points, n));
    setResults(graded);
    setPhase("review");
    moveFocus("quiz-review");
  };
  const retake = () => {
    setResponses(quiz.channels.map(() => null));
    setHints(quiz.channels.map(() => []));
    setResults(null);
    setIndex(0);
    setRound((r) => r + 1);
    setPhase("answering");
    moveFocus();
  };

  if (phase === "intro") {
    const past = store.quizOf(quiz.id);
    return (
      <section aria-labelledby="quiz-intro">
        <h2 id="quiz-intro" tabIndex={-1}>
          Before you start
        </h2>
        <ul>
          <li>
            {n} {n === 1 ? "question" : "questions"}, no time limit.
          </li>
          <li>
            Move between questions freely and change any answer until you
            submit.
          </li>
          <li>
            Solutions and explanations appear only after you submit. Hints are
            there if you ask for them.
          </li>
          <li>
            Each fully right answer earns 1 point; a question with several right
            options earns partial credit.
          </li>
          <li>{(quiz.variant ?? 0) === 0 ? 'Questions come in lesson order.' : `Questions come in a shuffled order (variant ${quiz.variant ?? 0}); your score does not depend on the order.`}</li>
          <li>Your score is saved in this browser only.</li>
          <li>{ANSWER_SECRECY}</li>
        </ul>
        <p>
          {past === null
            ? "No attempts yet."
            : `Attempts: ${past.attempts}. Best score: ${past.bestPercent}%. Last score: ${past.lastPercent}%.`}
        </p>
        <Button onClick={start}>Start quiz</Button>
      </section>
    );
  }

  if (phase === "review" && results !== null) {
    const points = results.reduce((sum, g) => sum + g.attempt.score, 0);
    return (
      <section aria-labelledby="quiz-review">
        <h2 id="quiz-review" tabIndex={-1}>
          Your result: {formatPoints(points)} of {n} points (
          {percentOf(points, n)}%)
        </h2>
        <p>
          {results.filter((r) => r.attempt.correct).length} fully right,{" "}
          {
            results.filter((r) => !r.attempt.correct && r.attempt.score > 0)
              .length
          }{" "}
          partly right,{" "}
          {results.filter((r) => r.attempt.response === null).length} not
          answered.
        </p>
        <ol className="quiz-review">
          {results.map((r, i) => {
            const c = quiz.channels[i] as QuestionChannel;
            return (
              <li key={c.question.id}>
                <h3>
                  Question {i + 1}: {verdictOf(r)}
                </h3>
                <p>{c.question.prompt}</p>
                <p>
                  <strong>Your answer:</strong>{" "}
                  {describeResponse(c.question, r.attempt.response)}
                </p>
                <p>{r.feedback.join(" ")}</p>
                <OptionFeedbackList result={r} />
                <p>
                  <strong>Explanation:</strong> {r.explanation}
                </p>
                <p>
                  <a
                    href={hrefFor("lesson", { lessonId: c.question.lessonId })}
                  >
                    Review lesson {c.question.lessonId}
                  </a>
                </p>
              </li>
            );
          })}
        </ol>
        <p>
          <Button onClick={retake}>Retake quiz</Button>{" "}
          <a href={hrefFor("exams")}>All quizzes</a>
        </p>
      </section>
    );
  }

  const channel = quiz.channels[index] as QuestionChannel;
  const questionHints = hints[index] ?? [];
  return (
    <div className="quiz">
      <nav aria-label="Questions" className="quiz-nav">
        <p id="quiz-progress-label">
          {answered} of {n} answered
        </p>
        <progress
          value={answered}
          max={n}
          aria-labelledby="quiz-progress-label"
        />
        <ol>
          {quiz.channels.map((c, i) => (
            <li key={c.question.id}>
              <button
                type="button"
                className="quiz-nav__item"
                aria-current={
                  i === index && phase === "answering" ? "step" : undefined
                }
                aria-label={`Question ${i + 1}, ${responses[i] === null ? "not answered" : "answered"}`}
                onClick={() => {
                  setPhase("answering");
                  go(i);
                }}
              >
                {i + 1}
                {responses[i] !== null ? " ✓" : ""}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      {phase === "confirm" && (
        <section aria-labelledby="quiz-confirm" className="quiz-confirm">
          <h2 id="quiz-confirm" tabIndex={-1}>
            Submit your answers?
          </h2>
          <p>
            You answered {answered} of {n} questions.
            {answered < n ? " Unanswered questions score 0." : ""} After you
            submit you will see the solutions, and these answers can no longer
            change.
          </p>
          {answered < n && (
            <Feedback tone="warning">
              {n - answered === 1
                ? "1 question is"
                : `${n - answered} questions are`}{" "}
              not answered.
            </Feedback>
          )}
          <p>
            <Button onClick={submit}>Submit answers</Button>{" "}
            <Button
              variant="secondary"
              onClick={() => {
                setPhase("answering");
                moveFocus();
              }}
            >
              Keep working
            </Button>
          </p>
        </section>
      )}
      {/* Kept mounted while confirming, so "Keep working" returns to the same typed answers. */}
      <section aria-labelledby="quiz-question" hidden={phase === "confirm"}>
        <h2 id="quiz-question" tabIndex={-1}>
          Question {index + 1} of {n}
        </h2>
        {quiz.channels.map((c, i) => (
          // Every question stays mounted so its typed answer survives navigation.
          <div key={`${round}-${c.question.id}`} hidden={i !== index}>
            <fieldset className="check-question">
              <legend>{c.question.prompt}</legend>
              <QuestionInput
                question={c.question}
                onChange={(r) =>
                  setResponses((all) => all.map((x, j) => (j === i ? r : x)))
                }
              />
              <HintList hints={hints[i] ?? []} total={c.question.hintCount} />
            </fieldset>
          </div>
        ))}
        <p>
          {questionHints.length < channel.question.hintCount && (
            <Button
              variant="secondary"
              onClick={() => {
                const next = channel.hint(questionHints.length);
                if (next !== null)
                  setHints((all) =>
                    all.map((h, j) => (j === index ? [...h, next] : h)),
                  );
              }}
            >
              {questionHints.length === 0 ? "Show a hint" : "Show another hint"}
            </Button>
          )}
        </p>
        <p className="quiz-actions">
          <Button
            variant="secondary"
            disabled={index === 0}
            onClick={() => go(index - 1)}
          >
            Previous
          </Button>{" "}
          <Button
            variant="secondary"
            disabled={index === n - 1}
            onClick={() => go(index + 1)}
          >
            Next
          </Button>{" "}
          <Button
            onClick={() => {
              setPhase("confirm");
              moveFocus("quiz-confirm");
            }}
          >
            Submit quiz
          </Button>
        </p>
      </section>
    </div>
  );
}

function verdictOf(r: GradeResult): string {
  if (r.attempt.response === null) return "not answered";
  if (r.attempt.correct) return "correct";
  return r.attempt.score > 0
    ? `partly right (${Math.round(r.attempt.score * 100)}%)`
    : "not right";
}

function formatPoints(points: number): string {
  return points.toLocaleString("en-US", { maximumFractionDigits: 2 });
}
