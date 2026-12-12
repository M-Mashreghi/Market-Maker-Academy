import { describe, expect, it } from 'vitest';
import { GOLDEN_VARIANTS } from '../../test/replayGolden';
import { deriveStream, nextIntBelow, type PrngState } from '../engine/prng';
import { unwrap } from '../domain/result';
import { riskPolicyFromScenario } from '../risk/risk';
import { ZERO_FEES, type Ledger } from '../portfolio/ledger';
import type { DomainEvent, OrderId, PlayerAction, PriceTicks, Quantity, RunState, Transition } from '../types';
import { checkRunInvariants, type InvariantCode } from './invariants';
import { createEngine, inspectRun, isRejection, strictInvariantProbe } from './run';

function must(t: Transition): RunState {
  if (t.rejection) throw new Error(t.rejection.code);
  return t.state;
}

/** A random player trace with the strict probe on: any broken invariant would move the run to `error`. */
function randomRun(variantIndex: number, seed: string) {
  const variant = GOLDEN_VARIANTS[variantIndex];
  if (variant === undefined) throw new Error('variant');
  const api = createEngine({ ...variant.options, invariantProbe: strictInvariantProbe });
  const created = api.createRun(variant.scenario, seed);
  if (isRejection(created)) throw new Error(created.code);
  let rng: PrngState = unwrap(deriveStream(seed, 'invariant-trace'));
  const draw = (n: number) => {
    const d = nextIntBelow(rng, n);
    rng = d.state;
    return d.value;
  };
  let s = must(api.start(created));
  const end = variant.scenario.durationVirtualSec * 1_000;
  for (let t = 500; t < end; t += 500 + draw(1_500)) {
    s = must(api.advanceUntil(s, t));
    if (api.getPlayerView(s).status !== 'running') break;
    const view = api.getPlayerView(s);
    const mid = Math.floor(((view.bids[0]?.priceTicks ?? 10_000) + (view.asks[0]?.priceTicks ?? 10_000)) / 2);
    const side = draw(2) === 0 ? 'buy' : 'sell';
    const id = `t${t}` as OrderId;
    const quantity = (1 + draw(4)) as Quantity;
    const roll = draw(4);
    const own = view.myOrders[0];
    const action: PlayerAction =
      roll === 0 && own !== undefined
        ? { kind: 'cancel', orderId: own.id }
        : roll <= 1
          ? { kind: 'place_market', orderId: id, side, quantity }
          : { kind: 'place_limit', orderId: id, side, quantity, priceTicks: (mid + draw(9) - 4) as PriceTicks };
    s = api.submitAction(s, action).state;
    expect(inspectRun(s).fault, `${variant.name}/${seed}`).toBeNull();
  }
  s = must(api.advanceUntil(s, end));
  return { api, state: s, variant };
}

describe('run invariants on random traces', () => {
  it('hold after every step for 30 seeded traces across all variants (fees and shorts included)', () => {
    let playerFills = 0;
    for (let i = 0; i < 30; i += 1) {
      const { api, state, variant } = randomRun(i % GOLDEN_VARIANTS.length, `inv-${i}`);
      const run = inspectRun(state);
      expect(run.status, `${variant.name}/inv-${i}: ${run.fault ?? ''}`).toBe('finished');
      const policy = riskPolicyFromScenario(variant.scenario, variant.options.fees ?? ZERO_FEES);
      expect(checkRunInvariants({ book: run.book, ledger: run.ledger, events: run.events, playerPolicy: policy })).toEqual([]);
      // Conservation stated directly: cash plus the fee sink, and inventory, are unchanged in total.
      const accounts = Object.values(run.ledger.accounts);
      expect(accounts.reduce((n, a) => n + a.portfolio.cashMinor, 0) + run.ledger.feeSinkMinor).toBe(accounts.reduce((n, a) => n + a.initialCashMinor, 0));
      expect(accounts.reduce((n, a) => n + a.portfolio.position, 0)).toBe(accounts.reduce((n, a) => n + a.initialPosition, 0));
      playerFills += api.finish(state).fillCount;
    }
    expect(playerFills).toBeGreaterThan(100);
  }, 60_000);
});

describe('invariant diagnostics name the broken rule', () => {
  const { state, variant } = randomRun(1, 'tamper');
  const run = inspectRun(state);
  const policy = riskPolicyFromScenario(variant.scenario, variant.options.fees ?? ZERO_FEES);
  const fillIndex = run.events.findIndex((e) => e.type === 'fill');
  const codes = (over: { ledger?: Ledger; events?: readonly DomainEvent[]; book?: typeof run.book; shorts?: boolean }) =>
    new Set(
      checkRunInvariants({
        book: over.book ?? run.book,
        ledger: over.ledger ?? run.ledger,
        events: over.events ?? run.events,
        playerPolicy: { ...policy, shortAllowed: over.shorts ?? policy.shortAllowed },
      }).map((d) => d.code),
    );
  const withAccount = (actor: string, change: (a: Ledger['accounts'][string]) => Ledger['accounts'][string]): Ledger => {
    const account = run.ledger.accounts[actor];
    if (account === undefined) throw new Error(actor);
    return { ...run.ledger, accounts: { ...run.ledger.accounts, [actor]: change(account) } };
  };

  it('starts from a healthy run with fees and fills', () => {
    expect(fillIndex).toBeGreaterThan(0);
    expect(run.ledger.feeSinkMinor).toBeGreaterThan(0);
    expect(codes({})).toEqual(new Set());
  });

  it.each<[string, () => Set<InvariantCode>, InvariantCode[]]>([
    ['a tampered cash leg', () => codes({ ledger: { ...run.ledger, journal: run.ledger.journal.map((e, i) => (i === 0 ? { ...e, cashDeltaMinor: e.cashDeltaMinor + 1 } : e)) } }), ['FILL_DOUBLE_ENTRY', 'LEDGER_RECONCILE']],
    ['a missing fill event', () => codes({ events: run.events.filter((_, i) => i !== fillIndex).map((e, i) => ({ ...e, seq: i }) as DomainEvent) }), ['FILL_EVENT_MISMATCH', 'REBUILD_MISMATCH']],
    [
      'a fill event with a different price',
      () => codes({ events: run.events.map((e, i) => (i === fillIndex && e.type === 'fill' ? { ...e, fill: { ...e.fill, priceTicks: (e.fill.priceTicks + 1) as PriceTicks } } : e)) }),
      ['FILL_DOUBLE_ENTRY', 'REBUILD_MISMATCH'],
    ],
    ['a fee sink that does not match the fees charged', () => codes({ ledger: { ...run.ledger, feeSinkMinor: run.ledger.feeSinkMinor + 1 } }), ['LEDGER_RECONCILE', 'REBUILD_MISMATCH']],
    ['a gap in the event sequence', () => codes({ events: run.events.map((e, i) => (i === 3 ? { ...e, seq: 99_999 } : e) as DomainEvent) }), ['EVENT_SEQUENCE']],
    ['time going backwards in the log', () => codes({ events: run.events.map((e, i) => (i === run.events.length - 1 ? { ...e, at: 0 } : e) as DomainEvent) }), ['EVENT_SEQUENCE']],
    ['negative cash', () => codes({ ledger: withAccount('player', (a) => ({ ...a, portfolio: { ...a.portfolio, cashMinor: -1 as never } })) }), ['NEGATIVE_CASH']],
    ['a short position without short selling', () => codes({ ledger: withAccount('noise-taker-1', (a) => ({ ...a, portfolio: { ...a.portfolio, position: -1 as never } })) }), ['SHORT_POSITION']],
    ['a player position beyond the limit', () => codes({ ledger: withAccount('player', (a) => ({ ...a, portfolio: { ...a.portfolio, position: (policy.maxAbsInventory + 1) as never } })) }), ['POSITION_LIMIT']],
    [
      'a crossed book',
      () => {
        const fill = run.events[fillIndex];
        if (fill?.type !== 'fill') throw new Error('fill');
        const bid = { priceTicks: 20_000 as PriceTicks, orders: [{ id: 'x' as OrderId, actorId: 'player', side: 'buy', kind: 'limit', priceTicks: 20_000, quantity: 1, remaining: 1, arrivalSeq: 1, acceptedAt: 0, status: 'active' }] } as never;
        const ask = { priceTicks: 10_000 as PriceTicks, orders: [{ id: 'y' as OrderId, actorId: 'player', side: 'sell', kind: 'limit', priceTicks: 10_000, quantity: 1, remaining: 1, arrivalSeq: 2, acceptedAt: 0, status: 'active' }] } as never;
        return codes({ book: { bids: [bid], asks: [ask] } });
      },
      ['BOOK_STRUCTURE'],
    ],
  ])('detects %s', (_name, compute, expected) => {
    const found = compute();
    for (const code of expected) expect(found, `expected ${code}`).toContain(code);
  });
});

describe('reserve/release invariants (TASK-1.10.5)', () => {
  const variant = GOLDEN_VARIANTS[0];
  if (variant === undefined) throw new Error('variant');
  const api = createEngine({ invariantProbe: strictInvariantProbe });
  const created = api.createRun(variant.scenario, 'reserve');
  if (isRejection(created)) throw new Error(created.code);
  let s = must(api.advanceUntil(must(api.start(created)), 20_000));
  s = must(api.submitAction(s, { kind: 'place_limit', orderId: 'rb' as OrderId, side: 'buy', priceTicks: 9_000 as PriceTicks, quantity: 5 as Quantity }));
  s = must(api.submitAction(s, { kind: 'place_limit', orderId: 'ra' as OrderId, side: 'sell', priceTicks: 11_000 as PriceTicks, quantity: 4 as Quantity }));
  const run = inspectRun(s);
  const playerPolicy = riskPolicyFromScenario(variant.scenario, ZERO_FEES);
  const agentPolicy = { ...playerPolicy, maxAbsInventory: 1_000_000 };
  const codes = (over: { ledger?: Ledger; events?: readonly DomainEvent[]; book?: typeof run.book }) =>
    new Set(checkRunInvariants({ book: over.book ?? run.book, ledger: over.ledger ?? run.ledger, events: over.events ?? run.events, playerPolicy, agentPolicy }).map((d) => d.code));
  const playerCash = (cash: number): Ledger => {
    const a = run.ledger.accounts.player;
    if (a === undefined) throw new Error('player');
    return { ...run.ledger, accounts: { ...run.ledger.accounts, player: { ...a, portfolio: { ...a.portfolio, cashMinor: cash as never } } } };
  };

  it('a mid-run state with resting player and agent orders is healthy', () => {
    expect(run.book.bids.length + run.book.asks.length).toBeGreaterThan(2);
    expect(codes({})).toEqual(new Set());
  });

  it('detects an order the book still holds although the log canceled it', () => {
    const extraCancel = { type: 'order_canceled', orderId: 'rb', actorId: 'player', seq: run.events.length, at: 20_000, visibility: { scope: 'private' } } as unknown as DomainEvent;
    expect(codes({ events: [...run.events, extraCancel] })).toContain('OPEN_ORDERS_MISMATCH');
  });

  it('detects a book remainder that differs from the log', () => {
    const book = { ...run.book, bids: run.book.bids.map((l) => ({ ...l, orders: l.orders.map((o) => (o.id === 'rb' ? { ...o, remaining: 4 } : o)) })) };
    expect(codes({ book })).toContain('OPEN_ORDERS_MISMATCH');
  });

  it('detects a fill that touches an order the log never opened', () => {
    const fill = run.events.find((e) => e.type === 'fill');
    if (fill?.type !== 'fill') throw new Error('fill');
    const ghost = { ...fill, seq: run.events.length, fill: { ...fill.fill, id: 'F-ghost', makerOrderId: 'ghost' } } as DomainEvent;
    expect(codes({ events: [...run.events, ghost] })).toContain('OPEN_ORDERS_MISMATCH');
  });

  it('detects reserved cash above cash and reserved inventory above position', () => {
    expect(codes({ ledger: playerCash(44_999) })).toContain('RESERVATION_COVERAGE');
    expect(codes({ ledger: playerCash(45_000) }).has('RESERVATION_COVERAGE')).toBe(false);
    const a = run.ledger.accounts.player;
    if (a === undefined) throw new Error('player');
    const ledger = { ...run.ledger, accounts: { ...run.ledger.accounts, player: { ...a, portfolio: { ...a.portfolio, position: 3 as never } } } };
    expect(codes({ ledger })).toContain('RESERVATION_COVERAGE');
  });
});
