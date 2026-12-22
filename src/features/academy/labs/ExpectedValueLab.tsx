import { useState } from 'react';
import { Button, NumberInput, parseIntegerInput } from '../../../shared/ui';
import { expectedValue, formatFraction, type Face } from './expectedValue';

interface FaceInput {
  readonly payoff: string;
  readonly weight: string;
  readonly included: boolean;
}

const PRESETS: readonly (readonly [string, (face: number) => FaceInput])[] = [
  ['Pays the face value', (f) => ({ payoff: String(f), weight: '1', included: true })],
  ['Pays 10 times the face', (f) => ({ payoff: String(10 * f), weight: '1', included: true })],
  ['Pays 60 only on a six', (f) => ({ payoff: f === 6 ? '60' : '0', weight: '1', included: true })],
  ['Loaded die: six twice as likely', (f) => ({ payoff: String(f), weight: f === 6 ? '2' : '1', included: true })],
];
const FACES = [1, 2, 3, 4, 5, 6];

/**
 * A claim that pays according to one roll of a six-sided die (TASK-3.2).
 * Weights say how likely each face is; unticking "possible" conditions on a
 * signal such as "the roll is even".
 */
export function ExpectedValueLab() {
  const [faces, setFaces] = useState<FaceInput[]>(FACES.map(PRESETS[0]?.[1] ?? (() => ({ payoff: '0', weight: '1', included: true }))));
  const set = (i: number, patch: Partial<FaceInput>) => setFaces((all) => all.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const parsed = faces.map((f) => ({ p: parseIntegerInput(f.payoff, { min: -10_000, max: 10_000 }), w: parseIntegerInput(f.weight, { min: 0, max: 100 }), included: f.included }));
  const valid = parsed.every((f) => f.p.ok && f.w.ok);
  const ev = valid ? expectedValue(parsed.map((f) => ({ payoff: f.p.ok ? f.p.value : 0, weight: f.w.ok ? f.w.value : 0, included: f.included }) satisfies Face)) : null;
  return (
    <div className="lab" role="group" aria-label="Expected value of a die claim">
      <p className="lab-inputs">
        {PRESETS.map(([label, make]) => (
          <Button key={label} variant="secondary" onClick={() => setFaces(FACES.map(make))}>
            {label}
          </Button>
        ))}
      </p>
      <p className="lab-inputs">
        <Button variant="secondary" onClick={() => setFaces((all) => all.map((f, i) => ({ ...f, included: (i + 1) % 2 === 0 })))}>
          Signal: the roll is even
        </Button>
        <Button variant="secondary" onClick={() => setFaces((all) => all.map((f) => ({ ...f, included: true })))}>
          No signal
        </Button>
      </p>
      <div className="ev-faces">
        {faces.map((f, i) => (
          <fieldset key={i}>
            <legend>Face {i + 1}</legend>
            <NumberInput label="Payoff (ticks)" value={f.payoff} min={-10_000} max={10_000} step={1} onChange={(v) => set(i, { payoff: v })} />
            <NumberInput label="Weight" hint="How likely, relative to the others." value={f.weight} min={0} max={100} step={1} onChange={(v) => set(i, { weight: v })} />
            <label>
              <input type="checkbox" checked={f.included} onChange={(e) => set(i, { included: e.target.checked })} /> Possible
            </label>
          </fieldset>
        ))}
      </div>
      <p role="status" className="lab-result">
        {ev === null
          ? 'Fix the highlighted fields: payoffs are whole numbers of ticks and weights are whole numbers from 0 to 100.'
          : !ev.ok
            ? ev.message
            : `Expected value: ${formatFraction(ev.numerator, ev.denominator)} ticks. That is the sum of payoff times weight over the possible faces (${ev.numerator.toLocaleString('en-US')}), divided by their total weight (${ev.denominator}).`}
      </p>
    </div>
  );
}
