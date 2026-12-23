/**
 * Presentation formatting (TASK-8.1.4). The engine keeps exact integers:
 * prices in ticks, cash in minor units (cents). These helpers only turn
 * those integers into US-dollar text at the UI boundary, with integer string
 * arithmetic (`formatMinor`), so no display choice can change a result.
 */
import { formatMinor } from '../core/domain/units';
import type { CashMinor } from '../core/types';

/** "1234567" -> "1,234,567" (string arithmetic only). */
function group(whole: string): string {
  let out = '';
  for (let i = 0; i < whole.length; i += 1) {
    if (i > 0 && (whole.length - i) % 3 === 0) out += ',';
    out += whole[i];
  }
  return out;
}

/** Cash in minor units as dollars: 123456 -> "$1,234.56", -5 -> "-$0.05". Exact for any safe integer. */
export function usd(minor: number): string {
  if (!Number.isSafeInteger(minor)) throw new RangeError('usd: amount must be a safe integer of minor units.');
  const text = formatMinor(Math.abs(minor) as CashMinor);
  const [whole = '0', fraction = '00'] = text.split('.');
  return `${minor < 0 ? '-' : ''}$${group(whole)}.${fraction}`;
}

/** Like usd, with an explicit "+" on gains: "+$12.00", "-$3.50", "$0.00". */
export const signedUsd = (minor: number): string => (minor > 0 ? `+${usd(minor)}` : usd(minor));

/** A price in ticks as dollars per unit, given the scenario's tick value in minor units: 9901 ticks at 1 cent -> "$99.01". */
export function priceUsd(ticks: number, tickValueMinor: number): string {
  if (!Number.isSafeInteger(ticks) || !Number.isSafeInteger(tickValueMinor) || tickValueMinor <= 0) throw new RangeError('priceUsd: ticks and tick value must be safe integers.');
  return usd(ticks * tickValueMinor);
}
