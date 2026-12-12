/**
 * Locale-independent integer parsing for every numeric player input
 * (ACCESSIBILITY.md: "consistent numeric input semantics independent from
 * browser locale"). Prices, sizes and ticks are integers in the core, so the
 * UI never accepts decimals, grouping separators or exponents.
 */
export interface IntegerBounds {
  readonly min: number;
  readonly max: number;
}

export type IntegerParseResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly message: string };

const INTEGER_TEXT = /^-?\d+$/;

export function parseIntegerInput(raw: string, bounds: IntegerBounds): IntegerParseResult {
  if (!Number.isSafeInteger(bounds.min) || !Number.isSafeInteger(bounds.max) || bounds.min > bounds.max) {
    throw new Error('parseIntegerInput: bounds must be safe integers with min <= max.');
  }
  const text = raw.trim();
  const range = `${bounds.min} to ${bounds.max}`;
  if (text === '') return { ok: false, message: `Enter a whole number from ${range}.` };
  if (!INTEGER_TEXT.test(text)) {
    return { ok: false, message: `Use digits only, with no decimals, spaces or separators. Allowed: ${range}.` };
  }
  const value = Number(text);
  if (!Number.isSafeInteger(value) || value < bounds.min || value > bounds.max) {
    return { ok: false, message: `Out of range. Enter a whole number from ${range}.` };
  }
  return { ok: true, value: Object.is(value, -0) ? 0 : value };
}
