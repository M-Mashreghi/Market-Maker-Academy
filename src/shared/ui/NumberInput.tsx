import { useId, useState } from 'react';
import { parseIntegerInput, type IntegerParseResult } from './parseIntegerInput';

export interface NumberInputProps {
  readonly label: string;
  readonly value: string;
  readonly min: number;
  readonly max: number;
  readonly onChange: (raw: string) => void;
  /** Short instruction, e.g. the unit ("price in ticks"). */
  readonly hint?: string;
  readonly name?: string;
  /** Show the validation message before the field is blurred (e.g. after submit). */
  readonly forceShowError?: boolean;
  /**
   * Optional stricter parser with field-specific messages. It must accept only
   * values inside [min, max]; by default `parseIntegerInput` with those bounds.
   */
  readonly parse?: (raw: string) => IntegerParseResult;
}

/**
 * Integer input with a visible label, optional hint and an actionable error.
 * Uses `type="text"` + `inputMode="numeric"` instead of `type="number"`, whose
 * parsing and wheel behaviour vary by browser locale.
 */
export function NumberInput({ label, value, min, max, onChange, hint, name, forceShowError = false, parse }: NumberInputProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const [touched, setTouched] = useState(false);
  const result = parse ? parse(value) : parseIntegerInput(value, { min, max });
  const showError = !result.ok && (touched || forceShowError);
  const describedBy = [hint ? hintId : null, showError ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className="ui-field">
      <label className="ui-field__label" htmlFor={id}>
        {label}
      </label>
      {hint ? (
        <p className="ui-field__hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      <input
        id={id}
        name={name}
        className="ui-number-input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        spellCheck={false}
        value={value}
        aria-invalid={showError ? 'true' : 'false'}
        aria-describedby={describedBy || undefined}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => setTouched(true)}
      />
      {showError ? (
        <p className="ui-field__error" id={errorId}>
          {'Error: '}
          {result.message}
        </p>
      ) : null}
    </div>
  );
}
