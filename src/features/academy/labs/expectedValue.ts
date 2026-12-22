/**
 * Exact expected value of a payoff on a weighted six-sided die. Weights and
 * payoffs are integers, so the result is an exact fraction; it is rounded only
 * for display. Faces can be excluded to condition on a signal.
 */
export interface Face {
  readonly payoff: number;
  readonly weight: number;
  readonly included: boolean;
}

export type ExpectedValue = { readonly ok: true; readonly numerator: number; readonly denominator: number } | { readonly ok: false; readonly message: string };

export function expectedValue(faces: readonly Face[]): ExpectedValue {
  const kept = faces.filter((f) => f.included);
  const denominator = kept.reduce((n, f) => n + f.weight, 0);
  if (kept.length === 0) return { ok: false, message: 'No face is possible, so there is nothing to average. Keep at least one face.' };
  if (denominator === 0) return { ok: false, message: 'Every possible face has weight 0. Give at least one possible face a weight above 0.' };
  return { ok: true, numerator: kept.reduce((n, f) => n + f.payoff * f.weight, 0), denominator };
}

/** "35", "3.5" or "11.67 (35/3 exactly)". */
export function formatFraction(numerator: number, denominator: number): string {
  const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
  const g = gcd(numerator, denominator) || 1;
  const [n, d] = [numerator / g, denominator / g];
  const decimal = (n / d).toLocaleString('en-US', { maximumFractionDigits: 2 });
  let rest = d;
  while (rest % 2 === 0) rest /= 2;
  while (rest % 5 === 0) rest /= 5;
  const exact = rest === 1 && Math.abs((n / d) * 100 - Math.round((n / d) * 100)) < 1e-9;
  return exact ? decimal : `${decimal} (${n}/${d} exactly)`;
}

export const FAIR_DIE: readonly Face[] = [1, 2, 3, 4, 5, 6].map((n) => ({ payoff: n, weight: 1, included: true }));
