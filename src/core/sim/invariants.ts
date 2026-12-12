/**
 * Run-level invariants with explicit diagnostics (TASK-1.9.3).
 *
 * Double-entry view of every trade: each fill event must appear exactly once in
 * the ledger, as one debit and one credit whose cash, fee and inventory legs
 * net to zero once the venue fee sink is included. The ledger is also rebuilt
 * independently from the event log alone and compared account by account.
 */
import { checkBookInvariants, type OrderBook } from '../orderbook/book';
import { reconcile, type Ledger } from '../portfolio/ledger';
import { exposureOf, type RiskPolicy } from '../risk/risk';
import { PLAYER_ACTOR_ID, type ActorId, type DomainEvent } from '../types';

export type InvariantCode =
  | 'BOOK_STRUCTURE'
  | 'LEDGER_RECONCILE'
  | 'EVENT_SEQUENCE'
  | 'FILL_DOUBLE_ENTRY'
  | 'FILL_EVENT_MISMATCH'
  | 'REBUILD_MISMATCH'
  | 'NEGATIVE_CASH'
  | 'SHORT_POSITION'
  | 'POSITION_LIMIT'
  | 'OPEN_ORDERS_MISMATCH'
  | 'RESERVATION_COVERAGE';

export interface Diagnostic {
  readonly code: InvariantCode;
  readonly message: string;
}

export interface RunInvariantInput {
  readonly book: OrderBook;
  readonly ledger: Ledger;
  readonly events: readonly DomainEvent[];
  readonly playerPolicy: RiskPolicy;
  /** Policy for every non-player actor; when absent, agent reservations are not checked. */
  readonly agentPolicy?: RiskPolicy;
}

/** Every invariant that must hold after any committed step. Empty means healthy. */
export function checkRunInvariants(input: RunInvariantInput): Diagnostic[] {
  const out: Diagnostic[] = [];
  const add = (code: InvariantCode, message: string) => out.push({ code, message });
  const { book, ledger, events, playerPolicy, agentPolicy } = input;

  for (const p of checkBookInvariants(book)) add('BOOK_STRUCTURE', p);
  for (const p of reconcile(ledger)) add('LEDGER_RECONCILE', p);

  events.forEach((e, i) => {
    if (e.seq !== i) add('EVENT_SEQUENCE', `event ${i} has seq ${e.seq} (expected gap-free from 0)`);
    const prev = events[i - 1];
    if (prev !== undefined && e.at < prev.at) add('EVENT_SEQUENCE', `event ${i} at ${e.at} is earlier than event ${i - 1} at ${prev.at}`);
  });

  // Double entry per fill, cross-checked with the fill events.
  const fills = events.flatMap((e) => (e.type === 'fill' ? [e.fill] : []));
  const fillIds = fills.map((f) => f.id as string);
  if (fillIds.join('|') !== ledger.appliedFillIds.join('|')) {
    add('FILL_EVENT_MISMATCH', `fill events [${fillIds.length}] and ledger fills [${ledger.appliedFillIds.length}] differ in content or order`);
  }
  const entriesByFill = new Map<string, typeof ledger.journal>();
  for (const entry of ledger.journal) entriesByFill.set(entry.fillId, [...(entriesByFill.get(entry.fillId) ?? []), entry]);
  for (const fill of fills) {
    const entries = entriesByFill.get(fill.id) ?? [];
    const where = `fill ${fill.id}`;
    if (entries.length !== 2) {
      add('FILL_DOUBLE_ENTRY', `${where}: ${entries.length} journal legs (expected 2)`);
      continue;
    }
    const notional = fill.quantity * fill.priceTicks * ledger.tickValueMinor;
    const buyer = fill.aggressorSide === 'buy' ? fill.takerActorId : fill.makerActorId;
    const buyerFee = fill.aggressorSide === 'buy' ? fill.takerFeeMinor : fill.makerFeeMinor;
    const sellerFee = fill.aggressorSide === 'buy' ? fill.makerFeeMinor : fill.takerFeeMinor;
    const buy = entries.find((e) => e.actorId === buyer);
    const sell = entries.find((e) => e.actorId !== buyer);
    if (buy === undefined || sell === undefined) {
      add('FILL_DOUBLE_ENTRY', `${where}: legs do not belong to the buyer and the seller`);
      continue;
    }
    if (buy.positionDelta !== fill.quantity || sell.positionDelta !== -fill.quantity) add('FILL_DOUBLE_ENTRY', `${where}: inventory legs ${buy.positionDelta}/${sell.positionDelta} != +/-${fill.quantity}`);
    if (buy.cashDeltaMinor !== -notional - buyerFee) add('FILL_DOUBLE_ENTRY', `${where}: buyer cash leg ${buy.cashDeltaMinor} != -${notional} - fee ${buyerFee}`);
    if (sell.cashDeltaMinor !== notional - sellerFee) add('FILL_DOUBLE_ENTRY', `${where}: seller cash leg ${sell.cashDeltaMinor} != ${notional} - fee ${sellerFee}`);
    if (buy.feeMinor !== buyerFee || sell.feeMinor !== sellerFee) add('FILL_DOUBLE_ENTRY', `${where}: fee legs ${buy.feeMinor}/${sell.feeMinor} != ${buyerFee}/${sellerFee}`);
    const net = buy.cashDeltaMinor + sell.cashDeltaMinor + buy.feeMinor + sell.feeMinor;
    if (net !== 0) add('FILL_DOUBLE_ENTRY', `${where}: cash legs plus fee sink net to ${net}, not 0`);
  }

  // Independent rebuild of every account from the event log alone.
  const cash = new Map<string, number>();
  const position = new Map<string, number>();
  let sink = 0;
  for (const [actor, account] of Object.entries(ledger.accounts)) {
    cash.set(actor, account.initialCashMinor);
    position.set(actor, account.initialPosition);
  }
  for (const fill of fills) {
    const notional = fill.quantity * fill.priceTicks * ledger.tickValueMinor;
    const takerBuys = fill.aggressorSide === 'buy';
    const move = (actor: string, signedQty: number, fee: number) => {
      cash.set(actor, (cash.get(actor) ?? Number.NaN) + (signedQty > 0 ? -notional : notional) - fee);
      position.set(actor, (position.get(actor) ?? Number.NaN) + signedQty);
    };
    move(fill.takerActorId, takerBuys ? fill.quantity : -fill.quantity, fill.takerFeeMinor);
    move(fill.makerActorId, takerBuys ? -fill.quantity : fill.quantity, fill.makerFeeMinor);
    sink += fill.makerFeeMinor + fill.takerFeeMinor;
  }
  for (const [actor, account] of Object.entries(ledger.accounts)) {
    if (cash.get(actor) !== account.portfolio.cashMinor) add('REBUILD_MISMATCH', `${actor}: cash ${account.portfolio.cashMinor} != rebuilt from events ${cash.get(actor)}`);
    if (position.get(actor) !== account.portfolio.position) add('REBUILD_MISMATCH', `${actor}: position ${account.portfolio.position} != rebuilt from events ${position.get(actor)}`);
    if (account.portfolio.cashMinor < 0) add('NEGATIVE_CASH', `${actor}: cash ${account.portfolio.cashMinor} < 0 (no leverage)`);
    const shortsAllowed = actor === PLAYER_ACTOR_ID && playerPolicy.shortAllowed;
    if (!shortsAllowed && account.portfolio.position < 0) add('SHORT_POSITION', `${actor}: position ${account.portfolio.position} < 0 without short selling`);
  }
  if (sink !== ledger.feeSinkMinor) add('REBUILD_MISMATCH', `fee sink ${ledger.feeSinkMinor} != rebuilt from events ${sink}`);
  const player = ledger.accounts[PLAYER_ACTOR_ID];
  if (player !== undefined && Math.abs(player.portfolio.position) > playerPolicy.maxAbsInventory) {
    add('POSITION_LIMIT', `player position ${player.portfolio.position} exceeds +/-${playerPolicy.maxAbsInventory}`);
  }

  // Reserve/release: rebuild open orders from accept, fill, cancel and expiry events alone.
  const open = new Map<string, { actor: string; side: string; price: number | null; remaining: number }>();
  for (const e of events) {
    if (e.type === 'order_accepted') {
      open.set(e.order.id, { actor: e.order.actorId, side: e.order.side, price: e.order.kind === 'limit' ? e.order.priceTicks : null, remaining: e.order.quantity });
    } else if (e.type === 'fill') {
      for (const id of [e.fill.makerOrderId, e.fill.takerOrderId]) {
        const o = open.get(id);
        if (o === undefined) {
          add('OPEN_ORDERS_MISMATCH', `fill ${e.fill.id} touches order ${id}, which is not open in the event log`);
          continue;
        }
        o.remaining -= e.fill.quantity;
        if (o.remaining < 0) add('OPEN_ORDERS_MISMATCH', `order ${id} overfilled by fill ${e.fill.id}`);
        if (o.remaining <= 0) open.delete(id);
      }
    } else if (e.type === 'order_canceled' || e.type === 'order_expired') {
      if (!open.delete(e.orderId)) add('OPEN_ORDERS_MISMATCH', `${e.type} for order ${e.orderId}, which is not open in the event log`);
    }
  }
  const resting = [...book.bids, ...book.asks].flatMap((level) => level.orders);
  for (const o of resting) {
    const r = open.get(o.id);
    if (r === undefined) add('OPEN_ORDERS_MISMATCH', `order ${o.id} rests in the book but is not open in the event log`);
    else if (r.remaining !== o.remaining || r.actor !== o.actorId || r.side !== o.side || r.price !== o.priceTicks) {
      add('OPEN_ORDERS_MISMATCH', `order ${o.id}: book has ${o.side} ${o.remaining}@${o.priceTicks}, event log has ${r.side} ${r.remaining}@${r.price ?? 'market'}`);
    }
  }
  const restingIds = new Set(resting.map((o) => o.id as string));
  for (const id of open.keys()) if (!restingIds.has(id)) add('OPEN_ORDERS_MISMATCH', `order ${id} is open in the event log but not in the book`);

  // Reservations must stay covered: free cash and (without shorts) free inventory never negative.
  for (const [actor, account] of Object.entries(ledger.accounts)) {
    const policy = actor === PLAYER_ACTOR_ID ? playerPolicy : agentPolicy;
    if (policy === undefined) continue;
    const exposure = exposureOf(book, actor as ActorId, policy);
    if (!exposure.ok) {
      add('RESERVATION_COVERAGE', `${actor}: reservation cannot be computed (${exposure.rejection.code})`);
      continue;
    }
    const x = exposure.value;
    const p = account.portfolio;
    if (x.reservedCashMinor > p.cashMinor) add('RESERVATION_COVERAGE', `${actor}: reserved cash ${x.reservedCashMinor} exceeds cash ${p.cashMinor}`);
    if (!policy.shortAllowed && x.reservedPosition > p.position) add('RESERVATION_COVERAGE', `${actor}: reserved inventory ${x.reservedPosition} exceeds position ${p.position}`);
    if (p.position + x.restingBuyQuantity > policy.maxAbsInventory) add('RESERVATION_COVERAGE', `${actor}: position ${p.position} plus open buys ${x.restingBuyQuantity} exceeds ${policy.maxAbsInventory}`);
    if (policy.shortAllowed && p.position - x.restingSellQuantity < -policy.maxAbsInventory) add('RESERVATION_COVERAGE', `${actor}: position ${p.position} minus open sells ${x.restingSellQuantity} is below -${policy.maxAbsInventory}`);
  }
  return out;
}

/** One line per diagnostic, for probe output and test failure messages. */
export function formatDiagnostics(diagnostics: readonly Diagnostic[]): string[] {
  return diagnostics.map((d) => `${d.code}: ${d.message}`);
}
