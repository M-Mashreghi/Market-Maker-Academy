import { useEffect, useId, useRef, useState } from 'react';
import { gradeResponse, hintOf, MAX_INPUT_LENGTH, parseNumericAnswer, parseTypedNumber, publicQuestion, type GradeResult, type PublicQuestion, type QuestionResponse } from '../../content/grading';
import type { ProgressStore } from '../../content/progress';
import type { Question } from '../../content/schema';
import { Button } from '../../shared/ui';

/** What the question view may use: the public question, and functions that grade and give hints. */
export interface QuestionChannel {
  readonly question: PublicQuestion;
  readonly grade: (response: QuestionResponse | null, hintsShown: number) => GradeResult;
  readonly hint: (index: number) => string | null;
}

/** Keep the answer key on the grading side: the view receives only the channel. */
export function channelFor(q: Question): QuestionChannel {
  return { question: publicQuestion(q), grade: (r, h) => gradeResponse(q, r, h), hint: (i) => hintOf(q, i) };
}

/**
 * One check question (TASK-3.6.2, TASK-5.1): choice, numeric or order-entry.
 * Each answer is recorded as an attempt in local progress; the explanation
 * follows. Hints are shown one at a time on request and counted.
 */
export function CheckQuestion({ channel, store }: { readonly channel: QuestionChannel; readonly store: ProgressStore }) {
  const { question } = channel;
  const [response, setResponse] = useState<QuestionResponse | null>(null);
  const [result, setResult] = useState<GradeResult | null>(null);
  const [hints, setHints] = useState<readonly string[]>([]);
  const change = (r: QuestionResponse | null) => {
    setResult(null);
    setResponse(r);
  };
  const check = () => {
    if (response === null) return;
    const graded = channel.grade(response, hints.length);
    store.recordAttempt(question.id, graded.attempt.correct);
    setResult(graded);
  };
  const showHint = () => {
    const next = channel.hint(hints.length);
    if (next !== null) setHints([...hints, next]);
  };
  const tried = store.attemptsOf(question.id);
  return (
    <fieldset className="check-question">
      <legend>{question.prompt}</legend>
      <QuestionInput question={question} onChange={change} />
      <HintList hints={hints} total={question.hintCount} />
      <p>
        <Button variant="secondary" disabled={response === null} onClick={check}>
          Check answer
        </Button>{' '}
        {hints.length < question.hintCount && (
          <Button variant="secondary" onClick={showHint}>
            {hints.length === 0 ? 'Show a hint' : 'Show another hint'}
          </Button>
        )}{' '}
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
              <strong>{result.attempt.correct ? 'Correct.' : result.attempt.score > 0 ? 'Partly right.' : 'Not quite.'}</strong> {result.feedback.join(' ')}
            </p>
            <OptionFeedbackList result={result} />
            <p>{result.explanation}</p>
          </>
        )}
      </div>
    </fieldset>
  );
}

/** The answer input for any question type; reports a complete response or null. */
export function QuestionInput({ question, onChange }: { readonly question: PublicQuestion; readonly onChange: (r: QuestionResponse | null) => void }) {
  if (question.type === 'single_select' || question.type === 'multi_select') return <ChoiceInput question={question} onChange={onChange} />;
  if (question.type === 'numeric') return <NumericInput unit={question.unit} onChange={onChange} />;
  if (question.type === 'action') return <OrderInput book={question.book} onChange={onChange} />;
  return null;
}

/**
 * Hints shown so far. When the last hint appears, the "Show another hint"
 * button disappears, so focus moves to the list instead of being lost (TASK-5.7.6).
 */
export function HintList({ hints, total }: { readonly hints: readonly string[]; readonly total: number }) {
  const list = useRef<HTMLUListElement>(null);
  const shown = hints.length;
  const previous = useRef(shown);
  useEffect(() => {
    if (shown > previous.current && shown === total) list.current?.focus();
    previous.current = shown;
  }, [shown, total]);
  if (hints.length === 0) return null;
  return (
    <ul className="hints" aria-label="Hints" ref={list} tabIndex={-1}>
      {hints.map((h) => (
        <li key={h}>{h}</li>
      ))}
    </ul>
  );
}

/** After grading only: every option with whether it was chosen and whether it is right. */
export function OptionFeedbackList({ result }: { readonly result: GradeResult }) {
  if (result.options.length === 0) return null;
  return (
    <ul className="option-feedback" aria-label="Each option">
      {result.options.map((o) => (
        <li key={o.optionId}>
          {o.text} <strong>{optionVerdict(o.chosen, o.isAnswer)}</strong>
        </li>
      ))}
    </ul>
  );
}

function ChoiceInput({ question, onChange }: { readonly question: Extract<PublicQuestion, { type: 'single_select' | 'multi_select' }>; readonly onChange: (r: QuestionResponse | null) => void }) {
  const name = useId();
  const [chosen, setChosen] = useState<readonly string[]>([]);
  const multi = question.type === 'multi_select';
  const toggle = (id: string) => {
    const next = multi ? (chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id]) : [id];
    setChosen(next);
    onChange(next.length === 0 ? null : { kind: 'choice', optionIds: next });
  };
  return (
    <>
      {multi && <p className="muted">Choose every answer that applies.</p>}
      {question.options.map((o) => (
        <label key={o.id}>
          <input type={multi ? 'checkbox' : 'radio'} name={name} checked={chosen.includes(o.id)} onChange={() => toggle(o.id)} /> {o.text}
        </label>
      ))}
    </>
  );
}

function optionVerdict(chosen: boolean, isAnswer: boolean): string {
  if (chosen) return isAnswer ? 'You chose it, and it is right.' : 'You chose it, but it is not right.';
  return isAnswer ? 'You did not choose it, but it is right.' : 'Not chosen, and not right.';
}

const NUMBER_ERRORS = {
  not_a_number: 'Enter a number, such as 12 or 0.5.',
  wrong_unit: 'Give the answer in the unit asked for.',
} as const;

function NumericInput({ unit, onChange }: { readonly unit: string; readonly onChange: (r: QuestionResponse | null) => void }) {
  const id = useId();
  const [text, setText] = useState('');
  const parsed = parseNumericAnswer(text, unit);
  const error = parsed.ok || parsed.reason === 'empty' ? null : NUMBER_ERRORS[parsed.reason];
  const invalid = error !== null;
  return (
    <p>
      <label htmlFor={id}>Your answer ({unit})</label>{' '}
      <span id={`${id}-format`} className="ui-field__hint">
        Type a number such as 12, -3 or 0.5; you may add the unit.
      </span>{' '}
      <input
        id={id}
        className="ui-number-input"
        inputMode="decimal"
        maxLength={MAX_INPUT_LENGTH}
        autoComplete="off"
        value={text}
        aria-invalid={invalid ? 'true' : 'false'}
        aria-describedby={invalid ? `${id}-format ${id}-error` : `${id}-format`}
        onChange={(e) => {
          setText(e.target.value);
          const next = parseNumericAnswer(e.target.value, unit);
          onChange(next.ok ? { kind: 'numeric', value: next.value } : null);
        }}
      />
      {invalid && (
        <span id={`${id}-error`} className="ui-field__error">
          {' '}
          {error}
        </span>
      )}
    </p>
  );
}

type OrderDraft = { readonly kind: 'place_limit' | 'place_market'; readonly side: 'buy' | 'sell'; readonly price: string; readonly quantity: string };

function OrderInput({ book, onChange }: { readonly book: Extract<PublicQuestion, { type: 'action' }>['book']; readonly onChange: (r: QuestionResponse | null) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<OrderDraft>({ kind: 'place_limit', side: 'buy', price: '', quantity: '' });
  const update = (patch: Partial<OrderDraft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    const quantity = parseTypedNumber(next.quantity);
    const price = parseTypedNumber(next.price);
    const wholeQuantity = quantity !== null && Number.isSafeInteger(quantity) && quantity > 0;
    if (next.kind === 'place_market') onChange(wholeQuantity ? { kind: 'order', order: { kind: 'place_market', side: next.side, quantity } } : null);
    else onChange(wholeQuantity && price !== null && Number.isSafeInteger(price) && price > 0 ? { kind: 'order', order: { kind: 'place_limit', side: next.side, priceTicks: price, quantity } } : null);
  };
  const rows = Math.max(book.bids.length, book.asks.length);
  return (
    <>
      <table className="measures">
        <caption>The order book for this question</caption>
        <thead>
          <tr>
            <th scope="col">Bid size</th>
            <th scope="col">Bid price (ticks)</th>
            <th scope="col">Ask price (ticks)</th>
            <th scope="col">Ask size</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }, (_, i) => (
            <tr key={i}>
              <td>{book.bids[i]?.quantity ?? ''}</td>
              <td>{book.bids[i]?.priceTicks ?? ''}</td>
              <td>{book.asks[i]?.priceTicks ?? ''}</td>
              <td>{book.asks[i]?.quantity ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <label htmlFor={`${id}-kind`}>Order type</label>{' '}
        <select id={`${id}-kind`} value={draft.kind} onChange={(e) => update({ kind: e.target.value as OrderDraft['kind'] })}>
          <option value="place_limit">Limit order</option>
          <option value="place_market">Market order</option>
        </select>{' '}
        <label htmlFor={`${id}-side`}>Side</label>{' '}
        <select id={`${id}-side`} value={draft.side} onChange={(e) => update({ side: e.target.value as OrderDraft['side'] })}>
          <option value="buy">Buy</option>
          <option value="sell">Sell</option>
        </select>
      </p>
      <p>
        {draft.kind === 'place_limit' && (
          <>
            <label htmlFor={`${id}-price`}>Limit price (ticks)</label> <input id={`${id}-price`} className="ui-number-input" inputMode="numeric" maxLength={MAX_INPUT_LENGTH} autoComplete="off" value={draft.price} onChange={(e) => update({ price: e.target.value })} />{' '}
          </>
        )}
        <label htmlFor={`${id}-quantity`}>Quantity (units)</label> <input id={`${id}-quantity`} className="ui-number-input" inputMode="numeric" maxLength={MAX_INPUT_LENGTH} autoComplete="off" value={draft.quantity} onChange={(e) => update({ quantity: e.target.value })} />
      </p>
    </>
  );
}
