/**
 * Portfolio and cash ledger (TASK-1.4, ENGINE_FORMAL_SPEC sections 2 and 4).
 *
 * - Cash and inventory change ONLY by applying fills. Each fill moves notional
 *   cash from buyer to seller, inventory from seller to buyer, and each side's
 *   fee to the fee sink (the venue). Nothing else can create or destroy cash.
 * - A fill id can be applied once (`DUPLICATE_FILL`); a journal records every
 *   movement so `reconcile` can recompute balances from initial state + fills.
 * - Fees: integer basis points, ceiling toward the payer (ADR-0007), computed
 *   without any intermediate product that could overflow.
 * - Realized/unrealized P&L use FIFO lots at integer tick prices, so both are
 *   exact. Identity (tested): equity - initialEquity = realized + unrealized - fees.
 * - All arithmetic is checked; an overflow rejects the fill with no mutation.
 */
import type { ActorId, BasisPoints, CashMinor, EventSeq, Fill, FillId, Portfolio, Position, PriceTicks, Quantity, TickValueMinor, Valuation, VirtualTimeMs } from '../types';
import { ok, reject, type Result } from '../domain/result';
import { cashMinor, checkedAdd, checkedMul, checkedSub, notionalMinor, position as positionOf } from '../domain/units';
import type { Execution } from '../orderbook/book';

export const FEE_SINK_ACTOR_ID = 'venue' as ActorId;

export interface FeeSchedule {
  readonly makerBps: BasisPoints;
  readonly takerBps: BasisPoints;
}

export const ZERO_FEES: FeeSchedule = Object.freeze({ makerBps: 0 as BasisPoints, takerBps: 0 as BasisPoints });

/** An open inventory lot: signed quantity (negative = short) at an entry price. */
export interface Lot {
  readonly quantity: number;
  readonly priceTicks: number;
}

export interface Account {
  readonly portfolio: Portfolio;
  /** FIFO open lots; all share the sign of the position. */
  readonly lots: readonly Lot[];
  readonly realizedPnlMinor: number;
  readonly initialCashMinor: number;
  readonly initialPosition: number;
  readonly initialMarkTicks: number;
  readonly initialEquityMinor: number;
}

export interface JournalEntry {
  readonly fillId: FillId;
  readonly actorId: ActorId;
  readonly cashDeltaMinor: number;
  readonly positionDelta: number;
  readonly feeMinor: number;
}

export interface Ledger {
  readonly tickValueMinor: TickValueMinor;
  readonly accounts: Readonly<Record<string, Account>>;
  readonly feeSinkMinor: number;
  readonly appliedFillIds: readonly string[];
  readonly journal: readonly JournalEntry[];
}

export function createLedger(tickValueMinor: TickValueMinor): Ledger {
  return Object.freeze({ tickValueMinor, accounts: Object.freeze({}), feeSinkMinor: 0, appliedFillIds: Object.freeze([]), journal: Object.freeze([]) });
}

/** Fee for a notional at a rate, rounded up (toward the payer). Exact and overflow-free. */
export function computeFee(notional: CashMinor, bps: BasisPoints): Result<CashMinor> {
  if (notional < 0) return reject('INVALID_AMOUNT');
  const whole = checkedMul(Math.floor(notional / 10_000), bps);
  if (!whole.ok) return whole;
  const part = Math.ceil(((notional % 10_000) * bps) / 10_000);
  const fee = checkedAdd(whole.value, part);
  return fee.ok ? cashMinor(fee.value) : fee;
}

/** Open an account and capture its initial equity at the initial public mark. */
export function openAccount(ledger: Ledger, actor: ActorId, initialCash: number, initialPosition: number, initialMarkTicks: PriceTicks): Result<Ledger> {
  if (ledger.accounts[actor] !== undefined || actor === FEE_SINK_ACTOR_ID) return reject('INVALID_ID');
  const cash = cashMinor(initialCash);
  if (!cash.ok) return cash;
  const pos = positionOf(initialPosition);
  if (!pos.ok) return pos;
  const inventoryValue = checkedMul(pos.value, initialMarkTicks);
  if (!inventoryValue.ok) return inventoryValue;
  const inventoryMinor = checkedMul(inventoryValue.value, ledger.tickValueMinor);
  if (!inventoryMinor.ok) return inventoryMinor;
  const equity = checkedAdd(cash.value, inventoryMinor.value);
  if (!equity.ok) return equity;
  const account: Account = Object.freeze({
    portfolio: Object.freeze({ cashMinor: cash.value, position: pos.value, reservedCashMinor: 0 as CashMinor, reservedPosition: 0, feesPaidMinor: 0 as CashMinor }),
    lots: Object.freeze(pos.value === 0 ? [] : [Object.freeze({ quantity: pos.value, priceTicks: initialMarkTicks })]),
    realizedPnlMinor: 0,
    initialCashMinor: cash.value,
    initialPosition: pos.value,
    initialMarkTicks,
    initialEquityMinor: equity.value,
  });
  return ok(Object.freeze({ ...ledger, accounts: Object.freeze({ ...ledger.accounts, [actor]: account }) }));
}

/** Build an immutable Fill from a book execution, computing maker and taker fees. */
export function fillFromExecution(execution: Execution, id: FillId, seq: EventSeq, at: VirtualTimeMs, fees: FeeSchedule, tickValueMinor: TickValueMinor): Result<Fill> {
  const notional = notionalMinor(execution.quantity, execution.priceTicks, tickValueMinor);
  if (!notional.ok) return notional;
  const makerFee = computeFee(notional.value, fees.makerBps);
  if (!makerFee.ok) return makerFee;
  const takerFee = computeFee(notional.value, fees.takerBps);
  if (!takerFee.ok) return takerFee;
  return ok(
    Object.freeze({
      id,
      seq,
      at,
      makerOrderId: execution.makerOrderId,
      takerOrderId: execution.takerOrderId,
      makerActorId: execution.makerActorId,
      takerActorId: execution.takerActorId,
      aggressorSide: execution.aggressorSide,
      priceTicks: execution.priceTicks,
      quantity: execution.quantity,
      makerFeeMinor: makerFee.value,
      takerFeeMinor: takerFee.value,
    }),
  );
}

/** Apply a signed trade (qty > 0 buys, < 0 sells) to FIFO lots; returns new lots and realized P&L in minor units. */
function applyToLots(lots: readonly Lot[], signedQty: number, priceTicks: number, tickValue: number): Result<{ lots: Lot[]; realized: number }> {
  const result = lots.map((l) => ({ ...l }));
  let remaining = signedQty;
  let realized = 0;
  while (remaining !== 0 && result.length > 0 && Math.sign(result[0]?.quantity ?? 0) !== Math.sign(remaining)) {
    const lot = result[0] as Lot;
    const closing = Math.min(Math.abs(remaining), Math.abs(lot.quantity));
    // Closing a long at `price` realizes (price - entry); closing a short realizes (entry - price).
    const perUnitTicks = lot.quantity > 0 ? priceTicks - lot.priceTicks : lot.priceTicks - priceTicks;
    const pnl = checkedMul(closing, perUnitTicks);
    if (!pnl.ok) return pnl;
    const pnlMinor = checkedMul(pnl.value, tickValue);
    if (!pnlMinor.ok) return pnlMinor;
    const total = checkedAdd(realized, pnlMinor.value);
    if (!total.ok) return total;
    realized = total.value;
    const lotLeft = lot.quantity - Math.sign(lot.quantity) * closing;
    if (lotLeft === 0) result.shift();
    else result[0] = { quantity: lotLeft, priceTicks: lot.priceTicks };
    remaining -= Math.sign(remaining) * closing;
  }
  if (remaining !== 0) result.push({ quantity: remaining, priceTicks });
  return ok({ lots: result.map((l) => Object.freeze(l)), realized });
}

function applySide(account: Account, fillId: FillId, actor: ActorId, signedQty: number, notional: number, fee: number, price: number, tickValue: number): Result<{ account: Account; entry: JournalEntry }> {
  const gross = signedQty > 0 ? -notional : notional;
  const cashDelta = checkedSub(gross, fee);
  if (!cashDelta.ok) return cashDelta;
  const cash = cashMinor(account.portfolio.cashMinor + cashDelta.value);
  if (!cash.ok) return cash;
  const pos = positionOf(account.portfolio.position + signedQty);
  if (!pos.ok) return pos;
  const feesPaid = cashMinor(account.portfolio.feesPaidMinor + fee);
  if (!feesPaid.ok) return feesPaid;
  const lots = applyToLots(account.lots, signedQty, price, tickValue);
  if (!lots.ok) return lots;
  const realized = checkedAdd(account.realizedPnlMinor, lots.value.realized);
  if (!realized.ok) return realized;
  const portfolio: Portfolio = Object.freeze({ ...account.portfolio, cashMinor: cash.value, position: pos.value as Position, feesPaidMinor: feesPaid.value });
  return ok({
    account: Object.freeze({ ...account, portfolio, lots: Object.freeze(lots.value.lots), realizedPnlMinor: realized.value }),
    entry: Object.freeze({ fillId, actorId: actor, cashDeltaMinor: cashDelta.value, positionDelta: signedQty, feeMinor: fee }),
  });
}

/**
 * Apply one fill atomically to buyer, seller and fee sink. Rejections
 * (duplicate fill, unknown account, self-fill, invalid fee, overflow) leave the
 * ledger unchanged.
 */
export function applyFill(ledger: Ledger, fill: Fill): Result<Ledger> {
  if (ledger.appliedFillIds.includes(fill.id)) return reject('DUPLICATE_FILL');
  if (fill.makerActorId === fill.takerActorId) return reject('SELF_TRADE');
  const maker = ledger.accounts[fill.makerActorId];
  const taker = ledger.accounts[fill.takerActorId];
  if (maker === undefined || taker === undefined) return reject('UNKNOWN_ACCOUNT');
  if (!Number.isSafeInteger(fill.makerFeeMinor) || fill.makerFeeMinor < 0 || !Number.isSafeInteger(fill.takerFeeMinor) || fill.takerFeeMinor < 0) return reject('INVALID_FEE_RATE');
  const notional = notionalMinor(fill.quantity as Quantity, fill.priceTicks, ledger.tickValueMinor);
  if (!notional.ok) return notional;
  const takerBuys = fill.aggressorSide === 'buy';
  const qty = fill.quantity;
  const m = applySide(maker, fill.id, fill.makerActorId, takerBuys ? -qty : qty, notional.value, fill.makerFeeMinor, fill.priceTicks, ledger.tickValueMinor);
  if (!m.ok) return m;
  const t = applySide(taker, fill.id, fill.takerActorId, takerBuys ? qty : -qty, notional.value, fill.takerFeeMinor, fill.priceTicks, ledger.tickValueMinor);
  if (!t.ok) return t;
  const sink = checkedAdd(ledger.feeSinkMinor, fill.makerFeeMinor + fill.takerFeeMinor);
  if (!sink.ok) return sink;
  return ok(
    Object.freeze({
      tickValueMinor: ledger.tickValueMinor,
      accounts: Object.freeze({ ...ledger.accounts, [fill.makerActorId]: m.value.account, [fill.takerActorId]: t.value.account }),
      feeSinkMinor: sink.value,
      appliedFillIds: Object.freeze([...ledger.appliedFillIds, fill.id]),
      journal: Object.freeze([...ledger.journal, m.value.entry, t.value.entry]),
    }),
  );
}

export interface ValuationBreakdown extends Valuation {
  readonly realizedPnlMinor: number;
  readonly unrealizedPnlMinor: number;
  readonly feesPaidMinor: number;
}

/** Mark-to-market valuation at a public mark price. */
export function valueAccount(ledger: Ledger, actor: ActorId, markTicks: PriceTicks): Result<ValuationBreakdown> {
  const account = ledger.accounts[actor];
  if (account === undefined) return reject('UNKNOWN_ACCOUNT');
  const tv = ledger.tickValueMinor;
  const inventory = checkedMul(account.portfolio.position, markTicks);
  if (!inventory.ok) return inventory;
  const inventoryMinor = checkedMul(inventory.value, tv);
  if (!inventoryMinor.ok) return inventoryMinor;
  const equity = checkedAdd(account.portfolio.cashMinor, inventoryMinor.value);
  if (!equity.ok) return equity;
  let unrealized = 0;
  for (const lot of account.lots) {
    const u = checkedMul(lot.quantity, markTicks - lot.priceTicks);
    if (!u.ok) return u;
    const uMinor = checkedMul(u.value, tv);
    if (!uMinor.ok) return uMinor;
    const sum = checkedAdd(unrealized, uMinor.value);
    if (!sum.ok) return sum;
    unrealized = sum.value;
  }
  return ok(
    Object.freeze({
      markTicks,
      equityMinor: equity.value as CashMinor,
      pnlMinor: (equity.value - account.initialEquityMinor) as CashMinor,
      realizedPnlMinor: account.realizedPnlMinor,
      unrealizedPnlMinor: unrealized,
      feesPaidMinor: account.portfolio.feesPaidMinor,
    }),
  );
}

/**
 * Independent reconciliation: recompute every balance from initial state and
 * the journal, and check global conservation. Returns a list of problems
 * (empty when the ledger is consistent).
 */
export function reconcile(ledger: Ledger): string[] {
  const problems: string[] = [];
  let cashInitial = 0;
  let cashNow = 0;
  let positionInitial = 0;
  let positionNow = 0;
  for (const [actor, account] of Object.entries(ledger.accounts)) {
    const entries = ledger.journal.filter((e) => e.actorId === actor);
    const cash = entries.reduce((sum, e) => sum + e.cashDeltaMinor, account.initialCashMinor);
    const pos = entries.reduce((sum, e) => sum + e.positionDelta, account.initialPosition);
    const fees = entries.reduce((sum, e) => sum + e.feeMinor, 0);
    if (cash !== account.portfolio.cashMinor) problems.push(`${actor}: cash ${account.portfolio.cashMinor} != initial + fills ${cash}`);
    if (pos !== account.portfolio.position) problems.push(`${actor}: position ${account.portfolio.position} != initial + fills ${pos}`);
    if (fees !== account.portfolio.feesPaidMinor) problems.push(`${actor}: fees ${account.portfolio.feesPaidMinor} != journal ${fees}`);
    const lotSum = account.lots.reduce((sum, l) => sum + l.quantity, 0);
    if (lotSum !== account.portfolio.position) problems.push(`${actor}: open lots ${lotSum} != position ${account.portfolio.position}`);
    cashInitial += account.initialCashMinor;
    cashNow += account.portfolio.cashMinor;
    positionInitial += account.initialPosition;
    positionNow += account.portfolio.position;
  }
  if (cashNow + ledger.feeSinkMinor !== cashInitial) problems.push(`cash not conserved: ${cashNow} + fees ${ledger.feeSinkMinor} != ${cashInitial}`);
  if (positionNow !== positionInitial) problems.push(`inventory not conserved: ${positionNow} != ${positionInitial}`);
  const journalFees = ledger.journal.reduce((sum, e) => sum + e.feeMinor, 0);
  if (journalFees !== ledger.feeSinkMinor) problems.push(`fee sink ${ledger.feeSinkMinor} != fees charged ${journalFees}`);
  if (new Set(ledger.appliedFillIds).size !== ledger.appliedFillIds.length) problems.push('a fill id was applied twice');
  return problems;
}
