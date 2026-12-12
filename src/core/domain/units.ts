/**
 * Runtime constructors and checked arithmetic for the branded units in
 * ../types/units.ts (TASK-1.1, ADR-0007 "Units" and "Overflow policy").
 *
 * Every constructor validates before branding; every arithmetic helper checks
 * the safe-integer range and returns NUMERIC_OVERFLOW instead of rounding,
 * clamping or producing an unsafe number.
 */
import {
  LIMITS,
  type ActorId,
  type BasisPoints,
  type CashMinor,
  type DomainErrorCode,
  type EventSeq,
  type OrderId,
  type Position,
  type PriceTicks,
  type Quantity,
  type TickValueMinor,
  type VirtualTimeMs,
} from '../types';
import { ok, reject, type Result } from './result';

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function integerIn<T>(value: unknown, min: number, max: number, code: DomainErrorCode): Result<T> {
  if (!isNumber(value) || !Number.isSafeInteger(value) || value < min || value > max) return reject(code);
  return ok((Object.is(value, -0) ? 0 : value) as T);
}

/**
 * A price in ticks: positive integer up to LIMITS.maxPriceTicks.
 * A finite but fractional value is OFF_TICK_PRICE (between two grid points);
 * anything else invalid is INVALID_PRICE.
 */
export function priceTicks(value: unknown): Result<PriceTicks> {
  if (isNumber(value) && !Number.isInteger(value) && value > 1 && value < LIMITS.maxPriceTicks) return reject('OFF_TICK_PRICE');
  return integerIn<PriceTicks>(value, 1, LIMITS.maxPriceTicks, 'INVALID_PRICE');
}

/** An order or fill size: positive whole units up to LIMITS.maxQuantity. Zero and negatives are rejected. */
export function quantity(value: unknown): Result<Quantity> {
  return integerIn<Quantity>(value, 1, LIMITS.maxQuantity, 'INVALID_QUANTITY');
}

/** Cash (balance or signed delta) in minor units, |cash| <= LIMITS.maxAbsCashMinor. */
export function cashMinor(value: unknown): Result<CashMinor> {
  if (!isNumber(value) || !Number.isInteger(value)) return reject('INVALID_AMOUNT');
  return integerIn<CashMinor>(value, -LIMITS.maxAbsCashMinor, LIMITS.maxAbsCashMinor, 'NUMERIC_OVERFLOW');
}

export function tickValueMinor(value: unknown): Result<TickValueMinor> {
  return integerIn<TickValueMinor>(value, 1, LIMITS.maxTickValueMinor, 'INVALID_PRICE');
}

/** Signed inventory in whole units. Scenario position limits are enforced by risk policy (TASK-1.7). */
export function position(value: unknown): Result<Position> {
  return integerIn<Position>(value, -LIMITS.maxQuantity, LIMITS.maxQuantity, 'INVALID_QUANTITY');
}

/** Fee rate in integer basis points, 0..10000 (0% to 100%). */
export function basisPoints(value: unknown): Result<BasisPoints> {
  return integerIn<BasisPoints>(value, 0, 10_000, 'INVALID_FEE_RATE');
}

export function virtualTimeMs(value: unknown): Result<VirtualTimeMs> {
  return integerIn<VirtualTimeMs>(value, 0, MAX_SAFE, 'NUMERIC_OVERFLOW');
}

export function eventSeq(value: unknown): Result<EventSeq> {
  return integerIn<EventSeq>(value, 0, MAX_SAFE, 'NUMERIC_OVERFLOW');
}

const ID_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;

export function orderId(value: unknown): Result<OrderId> {
  return typeof value === 'string' && ID_PATTERN.test(value) ? ok(value as OrderId) : reject('INVALID_ID');
}

export function actorId(value: unknown): Result<ActorId> {
  return typeof value === 'string' && ID_PATTERN.test(value) ? ok(value as ActorId) : reject('INVALID_ID');
}

// ------------------------------------------------------------ checked arithmetic

export function checkedAdd(a: number, b: number): Result<number> {
  const sum = a + b;
  return Number.isSafeInteger(a) && Number.isSafeInteger(b) && Number.isSafeInteger(sum) ? ok(sum) : reject('NUMERIC_OVERFLOW');
}

export function checkedSub(a: number, b: number): Result<number> {
  const diff = a - b;
  return Number.isSafeInteger(a) && Number.isSafeInteger(b) && Number.isSafeInteger(diff) ? ok(diff) : reject('NUMERIC_OVERFLOW');
}

/** a * b, rejected if the exact product could leave the safe range (checked before multiplying). */
export function checkedMul(a: number, b: number): Result<number> {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b)) return reject('NUMERIC_OVERFLOW');
  if (b !== 0 && Math.abs(a) > Math.floor(MAX_SAFE / Math.abs(b))) return reject('NUMERIC_OVERFLOW');
  const product = a * b;
  return Number.isSafeInteger(product) ? ok(product === 0 ? 0 : product) : reject('NUMERIC_OVERFLOW');
}

/** Cash value of `qty` units at `price`: qty * price * tickValue, checked and within the cash bound. */
export function notionalMinor(qty: Quantity, price: PriceTicks, tickValue: TickValueMinor): Result<CashMinor> {
  const perUnit = checkedMul(price, tickValue);
  if (!perUnit.ok) return perUnit;
  const total = checkedMul(qty, perUnit.value);
  if (!total.ok) return total;
  return cashMinor(total.value);
}

// ------------------------------------------------------------ exact conversions

/** Price per unit in minor currency units: ticks * tickValue. */
export function ticksToMinor(price: PriceTicks, tickValue: TickValueMinor): Result<CashMinor> {
  const value = checkedMul(price, tickValue);
  return value.ok ? cashMinor(value.value) : value;
}

/** Inverse of ticksToMinor. A per-unit price that is not on the tick grid is OFF_TICK_PRICE. */
export function minorToTicks(perUnitMinor: number, tickValue: TickValueMinor): Result<PriceTicks> {
  if (!Number.isSafeInteger(perUnitMinor) || perUnitMinor <= 0) return reject('INVALID_PRICE');
  if (perUnitMinor % tickValue !== 0) return reject('OFF_TICK_PRICE');
  return priceTicks(perUnitMinor / tickValue);
}

/**
 * Format minor units as an exact decimal string with `fractionDigits` digits,
 * using integer string arithmetic only (no floating point). Example: 990100, 2 -> "9901.00".
 */
export function formatMinor(value: CashMinor, fractionDigits = 2): string {
  if (!Number.isInteger(fractionDigits) || fractionDigits < 0 || fractionDigits > 6) {
    throw new RangeError('formatMinor: fractionDigits must be an integer from 0 to 6.');
  }
  const negative = value < 0;
  const digits = String(Math.abs(value)).padStart(fractionDigits + 1, '0');
  const whole = digits.slice(0, digits.length - fractionDigits);
  const fraction = digits.slice(digits.length - fractionDigits);
  return `${negative ? '-' : ''}${whole}${fractionDigits > 0 ? `.${fraction}` : ''}`;
}

/**
 * Parse an exact decimal string ("-12.5", "100.05") into minor units without
 * floating point. More fraction digits than `fractionDigits` is rejected rather
 * than rounded. Inverse of formatMinor.
 */
export function parseMinor(text: string, fractionDigits = 2): Result<CashMinor> {
  const match = /^(-)?(\d{1,16})(?:\.(\d+))?$/.exec(text.trim());
  if (!match) return reject('INVALID_AMOUNT');
  const [, sign, whole = '0', fraction = ''] = match;
  if (fraction.length > fractionDigits) return reject('INVALID_AMOUNT');
  const digits = `${whole}${fraction.padEnd(fractionDigits, '0')}`.replace(/^0+(?=\d)/, '');
  const magnitude = Number(digits);
  if (!Number.isSafeInteger(magnitude)) return reject('NUMERIC_OVERFLOW');
  return cashMinor(sign ? -magnitude : magnitude);
}
