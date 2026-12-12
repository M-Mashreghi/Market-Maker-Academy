import { describe, expect, it } from 'vitest';
import { parseIntegerInput } from './parseIntegerInput';

const bounds = { min: 1, max: 1000 };

describe('parseIntegerInput', () => {
  it.each([
    ['1', 1],
    [' 42 ', 42],
    ['1000', 1000],
    ['007', 7],
  ])('accepts %j as %d', (raw, value) => {
    expect(parseIntegerInput(raw, bounds)).toEqual({ ok: true, value });
  });

  it('normalizes negative zero', () => {
    expect(parseIntegerInput('-0', { min: -5, max: 5 })).toEqual({ ok: true, value: 0 });
  });

  it.each(['1.5', '1,000', '1 000', '1e3', '+5', '0x10', 'abc', '\uFF11\uFF12', '\u0661\u0662'])(
    'rejects locale-dependent or non-integer text %j',
    (raw) => {
      const result = parseIntegerInput(raw, bounds);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).toMatch(/digits only/);
    },
  );

  it('rejects empty input with the allowed range', () => {
    expect(parseIntegerInput('  ', bounds)).toEqual({ ok: false, message: 'Enter a whole number from 1 to 1000.' });
  });

  it('rejects out-of-range and unsafe values', () => {
    expect(parseIntegerInput('0', bounds).ok).toBe(false);
    expect(parseIntegerInput('1001', bounds).ok).toBe(false);
    expect(parseIntegerInput('9007199254740993', { min: 0, max: Number.MAX_SAFE_INTEGER }).ok).toBe(false);
  });

  it('throws on invalid bounds (programming error, not user error)', () => {
    expect(() => parseIntegerInput('1', { min: 5, max: 1 })).toThrow(/min <= max/);
    expect(() => parseIntegerInput('1', { min: 0.5, max: 1 })).toThrow(/safe integers/);
  });
});
