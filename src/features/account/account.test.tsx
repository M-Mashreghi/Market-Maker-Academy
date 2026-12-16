// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createGameAdapter, submitQuote } from '../../app/gameAdapter';
import { createEngine, inspectRun, isRejection } from '../../core/sim';
import { GAME_MODES, type GameMode } from '../play/modes';
import { startRunFromId } from '../play/runSetup';
import { AccountPanel } from './AccountPanel';
import { accountValue, fillRows, money, riskAlerts, signedMoney } from './account';
import { timeline } from './timeline';
import { TradeLog } from './TradeLog';

afterEach(cleanup);

/** Quote around the market every 5 seconds and yield after each step. */
function play(mode: GameMode, seed: string, check: (a: ReturnType<typeof createGameAdapter>) => void, fees = mode.engineOptions.fees) {
  const api = createEngine({ ...mode.engineOptions, ...(fees === undefined ? {} : { fees }) });
  const created = api.createRun(mode.scenario, seed);
  if (isRejection(created)) throw new Error(created.code);
  const adapter = createGameAdapter(api, api.start(created).state);
  const end = mode.scenario.durationVirtualSec * 1_000;
  for (let t = 0, n = 1; t < end; t += 5_000, n += 1) {
    const v = adapter.getView();
    const mid = v.bids[0] !== undefined && v.asks[0] !== undefined ? Math.floor((v.bids[0].priceTicks + v.asks[0].priceTicks) / 2) : 10_000;
    for (const o of v.myOrders) adapter.dispatch({ kind: 'cancel', orderId: o.id });
    submitQuote(adapter, { bid: mid - 2, ask: mid + 2, size: 2 }, n);
    check(adapter);
    adapter.advanceTo(t + 5_000);
    check(adapter);
  }
  return adapter;
}

const field = (panel: HTMLElement, name: string) => within(panel).getByRole('button', { name: `What is ${name}?` }).closest('div')?.querySelector('dd')?.textContent ?? '';

describe('account panel', () => {
  it.each(GAME_MODES.map((m) => [m.id, m] as const))('%s: shows the engine portfolio after every fill, and ends on the engine valuation', (_id, mode) => {
    let fills = 0;
    const adapter = play(mode, 'account01', (a) => {
      const { view, events } = a.getSnapshot();
      const rows = fillRows(events, mode.scenario);
      expect(rows).toHaveLength(view.myFills.length);
      const last = rows[rows.length - 1];
      if (last !== undefined) expect([last.cashAfterMinor, last.positionAfter]).toEqual([view.portfolio.cashMinor, view.portfolio.position]);
      if (rows.length === fills) return;
      fills = rows.length;
      render(<AccountPanel view={view} events={events} scenario={mode.scenario} />);
      const panel = screen.getByRole('region', { name: 'Your account' });
      expect(field(panel, 'cash').startsWith(money(view.portfolio.cashMinor))).toBe(true);
      expect(field(panel, 'inventory').startsWith(`${view.portfolio.position} units`)).toBe(true);
      cleanup();
    });
    expect(fills).toBeGreaterThan(3);
    const { view, events } = adapter.getSnapshot();
    const result = adapter.finish();
    const value = accountValue(view, events, mode.scenario);
    expect({ markTicks: value.mark.ticks, equityMinor: value.equityMinor, pnlMinor: value.pnlMinor }).toEqual(result.valuation);
  });

  it('accounts for fees in every fill row', () => {
    const mode = GAME_MODES[0] as GameMode;
    const adapter = play(mode, 'account02', () => undefined, { makerBps: 5, takerBps: 10 } as GameMode['engineOptions']['fees']);
    const { view, events } = adapter.getSnapshot();
    const rows = fillRows(events, mode.scenario);
    expect(rows.reduce((n, r) => n + r.feeMinor, 0)).toBe(view.portfolio.feesPaidMinor);
    expect(view.portfolio.feesPaidMinor).toBeGreaterThan(0);
    expect(rows[rows.length - 1]?.cashAfterMinor).toBe(view.portfolio.cashMinor);
  });

  it('explains a term on request and closes it with Escape', () => {
    const run = startRunFromId('classic-00010f10ffab');
    if ('error' in run) throw new Error(run.error);
    const { view, events } = createGameAdapter(run.api, run.state).getSnapshot();
    render(<AccountPanel view={view} events={events} scenario={(GAME_MODES[0] as GameMode).scenario} />);
    const help = screen.getByText(/The public price used to value your units/);
    expect(help).not.toBeVisible();
    const button = screen.getByRole('button', { name: 'What is mark price?' });
    fireEvent.click(button);
    expect(help).toBeVisible();
    fireEvent.keyDown(button, { key: 'Escape' });
    expect(help).not.toBeVisible();
  });

  it('warns about a position near the limit, one-sided orders and reserved cash, and stays quiet otherwise', () => {
    const { scenario } = GAME_MODES[0] as GameMode;
    const run = startRunFromId('classic-00010f10ffab');
    if ('error' in run) throw new Error(run.error);
    const adapter = createGameAdapter(run.api, run.state);
    const ids = () => riskAlerts(adapter.getView(), scenario).map((a) => a.id);
    expect(ids()).toEqual([]);
    adapter.dispatch({ kind: 'place_limit', orderId: 'b', side: 'buy', priceTicks: 9_998, quantity: 2 } as never);
    expect(ids()).toEqual(['one-sided-buy']);
    const view = adapter.getView();
    const held = (position: number) => riskAlerts({ ...view, myOrders: [], portfolio: { ...view.portfolio, position } } as never, scenario).map((a) => a.id);
    expect(held(19)).toEqual([]);
    expect(held(20)).toEqual(['long']);
    expect(held(0)).toEqual(['flat']);
    expect(riskAlerts({ ...view, myOrders: [], portfolio: { ...view.portfolio, reservedCashMinor: 950_000 } } as never, scenario).map((a) => a.id)).toContain('cash');
  });

  it('writes signs on money', () => {
    expect([signedMoney(150), signedMoney(-150), signedMoney(0)]).toEqual(['+1.50', '-1.50', '0.00']);
  });
});

describe('trade log', () => {
  it('links each fill to the event that accepted its order', () => {
    const mode = GAME_MODES[0] as GameMode;
    const { events, samples } = play(mode, 'account03', () => undefined).getSnapshot();
    for (const r of fillRows(events, mode.scenario)) {
      const source = events.find((e) => e.seq === r.orderSeq);
      expect(source).toMatchObject({ type: 'order_accepted', order: { id: r.orderId, side: r.side } });
    }
    render(<TradeLog events={events} samples={samples} scenario={mode.scenario} />);
    const first = fillRows(events, mode.scenario)[0];
    fireEvent.click(screen.getAllByRole('button', { name: `Show order ${first?.orderId} in the event log` })[0] as HTMLElement);
    expect(document.activeElement).toHaveTextContent(`You placed order ${first?.orderId}`);
  });

  it('logs rejections and cancels, and can hide trades between others', () => {
    const run = startRunFromId('classic-00010f10ffab');
    if ('error' in run) throw new Error(run.error);
    const adapter = createGameAdapter(run.api, run.state);
    submitQuote(adapter, { bid: 9_900, ask: 10_100, size: 2 }, 1);
    adapter.dispatch({ kind: 'cancel', orderId: 'q1-bid' } as never);
    adapter.dispatch({ kind: 'place_limit', orderId: 'big', side: 'sell', priceTicks: 10_100, quantity: 500 } as never);
    adapter.advanceTo(60_000);
    const { events, samples } = adapter.getSnapshot();
    render(<TradeLog events={events} samples={samples} scenario={(GAME_MODES[0] as GameMode).scenario} />);
    const list = screen.getByRole('list', { name: 'Events, newest first' });
    expect(list).toHaveTextContent('Other traders traded with each other at');
    fireEvent.click(screen.getByRole('checkbox'));
    expect(list).not.toHaveTextContent('each other');
    expect(list).toHaveTextContent('Your order q1-bid was canceled.');
    expect(list).toHaveTextContent(/Your order was rejected\. (Not enough free inventory|This order could push)/);
  });

  it.each(GAME_MODES.map((m) => [m.id, m] as const))('%s: shows nothing hidden, even after the end', (_id, mode) => {
    const api = createEngine(mode.engineOptions);
    const created = api.createRun(mode.scenario, 'hidden01');
    if (isRejection(created)) throw new Error(created.code);
    const full = inspectRun(api.advanceUntil(api.start(created).state, mode.scenario.durationVirtualSec * 1_000).state).events;
    const secretNews = full.flatMap((e) => (e.type === 'news' && e.visibility.scope === 'private' ? [e.headline] : []));
    const { events, samples, view } = play(mode, 'hidden01', () => undefined).getSnapshot();
    expect(events.some((e) => e.type === 'fair_value_update' || e.visibility.scope === 'private')).toBe(false);
    const { container } = render(
      <>
        <AccountPanel view={view} events={events} scenario={mode.scenario} />
        <TradeLog events={events} samples={samples} scenario={mode.scenario} />
      </>,
    );
    for (const secret of [...secretNews, 'fair value', 'noise-taker', 'uninformed-maker', 'informed-trader']) expect(container.textContent.toLowerCase()).not.toContain(secret.toLowerCase());
  });

  it('keeps events in order with their numbers', () => {
    const mode = GAME_MODES[1] as GameMode;
    const { events, samples } = play(mode, 'account04', () => undefined).getSnapshot();
    const items = timeline(events, samples, mode.scenario);
    expect(items.flatMap((i) => (i.seq === null ? [] : [i.seq]))).toEqual(events.map((e) => e.seq));
    expect(items.some((i) => i.text === 'news: Ratings agency downgrades SYNTH')).toBe(true);
  });
});
