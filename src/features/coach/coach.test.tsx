// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createGameAdapter, submitQuote } from '../../app/gameAdapter';
import type { FeeSchedule } from '../../core/portfolio/ledger';
import { createEngine, isRejection } from '../../core/sim';
import { GAME_MODES, type GameMode } from '../play/modes';
import { RunScreen } from '../play/RunScreen';
import { firstMoments } from './moments';
import { currentTip } from './tips';

afterEach(cleanup);
const classic = GAME_MODES[0] as GameMode;
const FEES = { makerBps: 5, takerBps: 10 } as FeeSchedule;

function open(fees?: FeeSchedule, mode = classic, seed = '00010f10ffab') {
  const api = createEngine({ ...mode.engineOptions, ...(fees === undefined ? {} : { fees }) });
  const created = api.createRun(mode.scenario, seed);
  if (isRejection(created)) throw new Error(created.code);
  return createGameAdapter(api, api.start(created).state);
}

describe('first moments', () => {
  it('explains the first order with the cash the engine really reserved, fees included', () => {
    for (const fees of [undefined, FEES]) {
      const a = open(fees);
      a.dispatch({ kind: 'place_limit', orderId: 'one', side: 'buy', priceTicks: 9_998, quantity: 2 } as never);
      const [m] = firstMoments(a.getSnapshot().events, classic.scenario, fees);
      const reserved = (a.getView().portfolio.reservedCashMinor / 100).toFixed(2);
      expect(m).toMatchObject({ id: 'quote', eventSeq: 1 });
      expect(m?.text).toContain(`reserves $${reserved} of your cash`);
      expect(m?.text.includes('highest possible fee')).toBe(fees !== undefined);
    }
  });

  it('explains the first fill from the fill event itself, with its fee', () => {
    const a = open(FEES);
    submitQuote(a, { bid: 9_998, ask: 10_002, size: 2 }, 1);
    a.advanceTo(60_000);
    const { events, view } = a.getSnapshot();
    const m = firstMoments(events, classic.scenario, FEES).find((x) => x.id === 'fill');
    const event = events[m?.eventSeq ?? -1];
    if (event?.type !== 'fill') throw new Error('not a fill');
    expect(event.fill.id).toBe(view.myFills[0]?.id);
    expect(m?.text).toContain(`you bought 2 units at ${event.fill.priceTicks} ticks`);
    expect(m?.text).toContain(`The fee of $${(event.fill.makerFeeMinor / 100).toFixed(2)} is already included`);
  });

  it('does not claim a reservation for an order that traded at once', () => {
    const a = open();
    a.advanceTo(10_000);
    const ask = a.getView().asks[0];
    if (ask === undefined) throw new Error('no ask');
    a.dispatch({ kind: 'place_limit', orderId: 'hit', side: 'buy', priceTicks: ask.priceTicks, quantity: 1 } as never);
    const [m] = firstMoments(a.getSnapshot().events, classic.scenario);
    expect(m?.text).toContain('so it traded at once');
  });

  it('explains the first rejection with its own event and reason, and only the first', () => {
    const a = open();
    for (const orderId of ['r1', 'r2']) a.dispatch({ kind: 'place_limit', orderId, side: 'sell', priceTicks: 10_000, quantity: 900 } as never);
    const { events } = a.getSnapshot();
    const moments = firstMoments(events, classic.scenario);
    expect(moments).toHaveLength(1);
    const event = events[moments[0]?.eventSeq ?? -1];
    if (event?.type !== 'order_rejected') throw new Error('not a rejection');
    expect(event.seq).toBe(1);
    expect(moments[0]?.text).toContain(event.rejection.message);
  });

  it('never guesses at private state in any mode', () => {
    for (const mode of GAME_MODES) {
      for (let i = 0; i < 10; i += 1) {
        const a = open(undefined, mode, `private${i}`);
        submitQuote(a, { bid: 9_998, ask: 10_002, size: 2 }, 1);
        a.advanceTo(90_000);
        const text = firstMoments(a.getSnapshot().events, mode.scenario).map((m) => m.text).join(' ');
        expect(text).not.toMatch(/informed|fair value|knew|noise|maker-|taker-|private/i);
      }
    }
  });
});

describe('guide on the desk', () => {
  it('tells a player without orders to quote again instead of waiting', () => {
    const a = open();
    submitQuote(a, { bid: 9_000, ask: 11_000, size: 1 }, 1);
    for (const o of a.getView().myOrders) a.dispatch({ kind: 'cancel', orderId: o.id });
    a.advanceTo(10_000);
    const { events, view } = a.getSnapshot();
    expect(currentTip(events, view.now, view.status, view.myOrders.length).id).toBe('requote');
  });

  it('jumps from an explanation to its event, and hides with Escape without losing focus', () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    fireEvent.click(screen.getByRole('button', { name: 'Submit quote' }));
    const show = screen.getByRole('button', { name: 'Show event 1 in the log' });
    fireEvent.click(show);
    expect(document.activeElement).toHaveTextContent('You placed order q1-bid');
    expect(document.activeElement).toHaveTextContent('Event 1');
    fireEvent.keyDown(show, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Tips for your first game' })).not.toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Show tips' });
    expect(toggle).toHaveFocus();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Hide tips' })).toHaveAttribute('aria-expanded', 'true');
  });
});
