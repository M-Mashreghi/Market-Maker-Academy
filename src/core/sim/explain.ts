/**
 * UI-safe explanations of risk rejections (TASK-1.10.4).
 *
 * Built only from the player's own view and the scenario's public limits, so
 * an explanation can never reveal hidden market data or other actors. It keeps
 * reserved cash, reserved inventory and open orders apart, as the formal spec
 * asks.
 */
import { formatMinor } from '../domain/units';
import { DOMAIN_ERROR_MESSAGES, type CashMinor, type DomainErrorCode, type DomainRejection, type PublicRunView } from '../types';

/** Rejection codes produced by pre-trade risk checks. */
export const RISK_REJECTION_CODES = ['POSITION_LIMIT', 'INSUFFICIENT_CASH', 'INSUFFICIENT_INVENTORY', 'CROSSED_QUOTE', 'NUMERIC_OVERFLOW'] as const satisfies readonly DomainErrorCode[];

export interface ExposureSummary {
  readonly cashMinor: number;
  readonly reservedCashMinor: number;
  /** Cash minus cash reserved by open buy orders. */
  readonly freeCashMinor: number;
  readonly position: number;
  readonly reservedPosition: number;
  /** Position minus units reserved by open sell orders. */
  readonly freeInventory: number;
  readonly openBuyQuantity: number;
  readonly openSellQuantity: number;
  readonly maxAbsInventory: number;
  /** Further units the player could still buy, counting open buy orders. */
  readonly buyHeadroom: number;
  /** Further units the player could still sell, counting open sell orders. */
  readonly sellHeadroom: number;
}

export function exposureSummary(view: PublicRunView, limits: { readonly maxAbsInventory: number; readonly shortAllowed: boolean }): ExposureSummary {
  const p = view.portfolio;
  const openBuy = view.myOrders.filter((o) => o.side === 'buy').reduce((n, o) => n + o.remaining, 0);
  const openSell = view.myOrders.filter((o) => o.side === 'sell').reduce((n, o) => n + o.remaining, 0);
  const sellFloor = limits.shortAllowed ? -limits.maxAbsInventory : 0;
  return Object.freeze({
    cashMinor: p.cashMinor,
    reservedCashMinor: p.reservedCashMinor,
    freeCashMinor: p.cashMinor - p.reservedCashMinor,
    position: p.position,
    reservedPosition: p.reservedPosition,
    freeInventory: p.position - p.reservedPosition,
    openBuyQuantity: openBuy,
    openSellQuantity: openSell,
    maxAbsInventory: limits.maxAbsInventory,
    buyHeadroom: Math.max(0, limits.maxAbsInventory - p.position - openBuy),
    sellHeadroom: Math.max(0, p.position - openSell - sellFloor),
  });
}

const units = (n: number) => `${n} ${Math.abs(n) === 1 ? 'unit' : 'units'}`;
const money = (minor: number) => formatMinor(minor as CashMinor);

/**
 * The catalog message plus, for risk codes, the player's own numbers that
 * explain it. Other codes return the catalog message unchanged.
 */
export function explainRejection(rejection: DomainRejection, summary: ExposureSummary): string {
  const base = DOMAIN_ERROR_MESSAGES[rejection.code];
  switch (rejection.code) {
    case 'INSUFFICIENT_CASH':
      return `${base} Free cash is ${money(summary.freeCashMinor)}: cash ${money(summary.cashMinor)} minus ${money(summary.reservedCashMinor)} reserved by your open buy orders.`;
    case 'INSUFFICIENT_INVENTORY':
      return `${base} Free inventory is ${units(summary.freeInventory)}: position ${summary.position} minus ${units(summary.reservedPosition)} reserved by your open sell orders.`;
    case 'POSITION_LIMIT':
      return `${base} Counting your open orders, you can buy ${units(summary.buyHeadroom)} more and sell ${units(summary.sellHeadroom)} more within the limit of ${summary.maxAbsInventory}.`;
    default:
      return base;
  }
}
