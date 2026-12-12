/**
 * Representative, hand-checked contract fixtures. They exist so that the type
 * contracts are exercised by the compiler and by unit tests before the engine
 * exists. Arithmetic mirrors examples/fixtures/accounting-golden.json.
 */
import type { DomainEvent } from './events';
import type { Fill } from './fill';
import type { LimitOrder, Quote } from './order';
import type { Portfolio } from './portfolio';
import type { ActorId, CashMinor, EventSeq, FillId, OrderId, Position, PriceTicks, Quantity, VirtualTimeMs } from './units';
import { PLAYER_ACTOR_ID } from './units';

const ticks = (n: number) => n as PriceTicks;
const qty = (n: number) => n as Quantity;
const cash = (n: number) => n as CashMinor;
const seq = (n: number) => n as EventSeq;
const at = (n: number) => n as VirtualTimeMs;

export const restingBid: LimitOrder = {
  id: 'A' as OrderId,
  actorId: 'maker-1' as ActorId,
  side: 'buy',
  kind: 'limit',
  priceTicks: ticks(10_000),
  quantity: qty(2),
  remaining: 2,
  arrivalSeq: seq(1),
  acceptedAt: at(0),
  status: 'active',
};

export const playerQuote: Quote = {
  bid: { priceTicks: ticks(9_990), quantity: qty(5) },
  ask: { priceTicks: ticks(10_010), quantity: qty(5) },
};

export const sampleFill: Fill = {
  id: 'F1' as FillId,
  seq: seq(3),
  at: at(1_500),
  makerOrderId: 'A' as OrderId,
  takerOrderId: 'T1' as OrderId,
  makerActorId: 'maker-1' as ActorId,
  takerActorId: PLAYER_ACTOR_ID,
  aggressorSide: 'sell',
  priceTicks: ticks(10_000),
  quantity: qty(2),
  makerFeeMinor: cash(0),
  takerFeeMinor: cash(0),
};

/** Accounting golden A001 end state: cash 990100, position 1. */
export const goldenEndPortfolio: Portfolio = {
  cashMinor: cash(990_100),
  position: 1 as Position,
  reservedCashMinor: cash(0),
  reservedPosition: 0,
  feesPaidMinor: cash(0),
};

export const sampleEvents: readonly DomainEvent[] = [
  { seq: seq(0), at: at(0), visibility: { scope: 'public' }, type: 'run_started', scenarioId: 'S01', scenarioVersion: 1 },
  { seq: seq(1), at: at(0), visibility: { scope: 'private' }, type: 'fair_value_update', fairValueTicks: ticks(10_003) },
  { seq: seq(2), at: at(0), visibility: { scope: 'public' }, type: 'order_accepted', order: restingBid },
  { seq: seq(3), at: at(1_500), visibility: { scope: 'public' }, type: 'fill', fill: sampleFill },
];
