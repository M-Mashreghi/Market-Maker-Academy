import { useId, useState } from 'react';
import type { ProgressStore } from '../../content/progress';
import type { Question } from '../../content/schema';
import { Button } from '../../shared/ui';

/**
 * One check question at the end of a lesson (TASK-3.6.2). Each answer is
 * recorded as an attempt in local progress; the explanation follows.
 */
export function CheckQuestion({ question, store }: { readonly question: Question; readonly store: ProgressStore }) {
  const name = useId();
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const [result, setResult] = useState<boolean | null>(null);
  const multi = question.type === 'multi_select';
  const toggle = (id: string) => {
    setResult(null);
    setChosen((c) => (multi ? (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]) : [id]));
  };
  const check = () => {
    const correct = chosen.length === question.correctIds.length && chosen.every((c) => question.correctIds.includes(c));
    store.recordAttempt(question.id, correct);
    setResult(correct);
  };
  const tried = store.attemptsOf(question.id);
  return (
    <fieldset className="check-question">
      <legend>{question.prompt}</legend>
      {question.options.map((o) => (
        <label key={o.id}>
          <input type={multi ? 'checkbox' : 'radio'} name={name} checked={chosen.includes(o.id)} onChange={() => toggle(o.id)} /> {o.text}
        </label>
      ))}
      <p>
        <Button variant="secondary" disabled={chosen.length === 0} onClick={check}>
          Check answer
        </Button>{' '}
        {tried !== null && (
          <span className="muted">
            Tried {tried.attempts} {tried.attempts === 1 ? 'time' : 'times'}, correct {tried.correct}.
          </span>
        )}
      </p>
      <div role="status">
        {result !== null && (
          <>
            <p>
              <strong>{result ? 'Correct.' : 'Not quite.'}</strong>
            </p>
            <p>{question.explanation}</p>
          </>
        )}
      </div>
    </fieldset>
  );
}
