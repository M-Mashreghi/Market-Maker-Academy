// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ExpectedValueLab } from './ExpectedValueLab';
import { MarketSandboxLab } from './MarketSandboxLab';
import { OrderTraceLab } from './OrderTraceLab';
import { QuoteSpreadLab } from './QuoteSpreadLab';

afterEach(cleanup);

describe('order trace lab', () => {
  it('lists each trade and the average, and explains an order larger than the book', async () => {
    render(<OrderTraceLab size={8} />);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['3 units at 10,002 ticks', '4 units at 10,003 ticks', '1 unit at 10,005 ticks']);
    expect(screen.getByRole('status')).toHaveTextContent('an average of 10,002.875 ticks per unit, 0.875 ticks per unit worse than the best price of 10,002.');
    await userEvent.click(screen.getByLabelText('sell'));
    const size = screen.getByLabelText('Order size (units)');
    await userEvent.clear(size);
    await userEvent.type(size, '15');
    expect(screen.getByRole('status')).toHaveTextContent('The new order sold 12 units');
    expect(screen.getByRole('status')).toHaveTextContent('the other 3 units expired unfilled');
  });
});

describe('order trace lab with limit orders and a queue', () => {
  it('shows a crossing limit order trade, rest and get cancelled', async () => {
    render(<OrderTraceLab size={8} limitTicks={10_003} />);
    expect(screen.getByRole('status')).toHaveTextContent('The other 1 unit could not trade at 10,003 or better, so it now rests in the book as a bid at 10,003 ticks.');
    expect(screen.getByRole('table', { name: 'The book after the order' })).toHaveTextContent('Bid10,0031');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel the resting 1 unit' }));
    expect(screen.getByRole('status')).toHaveTextContent('You cancelled the resting 1 unit.');
    expect(screen.getByRole('table', { name: 'The book after the cancel' })).not.toHaveTextContent('10,003');
    const limit = screen.getByLabelText(/^Limit price/);
    await userEvent.clear(limit);
    await userEvent.type(limit, '10001');
    expect(screen.getByRole('status')).toHaveTextContent('Nothing traded: no resting order was at 10,001 ticks or better');
    expect(screen.queryByRole('table', { name: 'The book after the cancel' })).toBeNull();
  });

  it('shows who is first in line and who fills', async () => {
    render(<OrderTraceLab size={3} book="queue" />);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['2 units at 10,002 ticks from Trader A', '1 unit at 10,002 ticks from you']);
    await userEvent.click(screen.getByLabelText(/arrived before Trader A's/));
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['2 units at 10,002 ticks from you', '1 unit at 10,002 ticks from Trader A']);
    expect(screen.getByRole('status')).toHaveTextContent('Your sell order traded 2 units.');
  });
});

describe('expected value lab', () => {
  it('starts at 3.5 and follows presets, weights and signals', async () => {
    render(<ExpectedValueLab />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Expected value: 3.5 ticks.');
    await userEvent.click(screen.getByRole('button', { name: 'Pays 60 only on a six' }));
    expect(status).toHaveTextContent('Expected value: 10 ticks.');
    await userEvent.click(screen.getByRole('button', { name: 'Signal: the roll is even' }));
    expect(status).toHaveTextContent('Expected value: 20 ticks.');
    await userEvent.click(screen.getByRole('button', { name: 'No signal' }));
    await userEvent.click(screen.getByRole('button', { name: 'Loaded die: six twice as likely' }));
    expect(status).toHaveTextContent('Expected value: 3.86 (27/7 exactly) ticks.');
  });

  it('explains when nothing is possible or a field is invalid', async () => {
    render(<ExpectedValueLab />);
    for (const box of screen.getAllByRole('checkbox')) await userEvent.click(box);
    expect(screen.getByRole('status')).toHaveTextContent('No face is possible');
    await userEvent.click(screen.getByRole('button', { name: 'No signal' }));
    const payoff = screen.getAllByLabelText('Payoff (ticks)')[0] as HTMLElement;
    await userEvent.clear(payoff);
    await userEvent.type(payoff, '1.5');
    expect(screen.getByRole('status')).toHaveTextContent('Fix the highlighted fields');
  });
});

describe('lab boundary values (TASK-3.7.5)', () => {
  const type = async (label: string | RegExp, value: string, index = 0) => {
    const field = screen.getAllByLabelText(label)[index] as HTMLElement;
    await userEvent.clear(field);
    if (value !== '') await userEvent.type(field, value);
  };

  it('order trace: sizes 1 and 20 work, 0 and 21 are refused; limits 9,990 and 10,010 work, 10,011 is refused', async () => {
    render(<OrderTraceLab size={1} />);
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['1 unit at 10,002 ticks']);
    await type('Order size (units)', '20');
    expect(screen.getByRole('status')).toHaveTextContent('The new order bought 12 units');
    expect(screen.getByRole('status')).toHaveTextContent('the other 8 units expired unfilled');
    for (const bad of ['0', '21', '', '2.5']) {
      await type('Order size (units)', bad);
      expect(screen.getByRole('status')).toHaveTextContent('Enter a size from 1 to 20 units.');
    }
    await type('Order size (units)', '20');
    await userEvent.click(screen.getByLabelText('limit'));
    await type(/^Limit price/, '10010');
    expect(screen.getByRole('status')).toHaveTextContent('The other 8 units could not trade at 10,010 or better');
    await type(/^Limit price/, '9990');
    await userEvent.click(screen.getByLabelText('sell'));
    expect(screen.getByRole('status')).toHaveTextContent('The new order sold 12 units');
    expect(screen.getByRole('status')).toHaveTextContent('The other 8 units could not trade at 9,990 or better');
    await type(/^Limit price/, '10011');
    expect(screen.getByRole('status')).toHaveTextContent('Enter a limit price from 9,990 to 10,010 ticks.');
  });

  it('expected value: extreme payoffs and weights stay exact; out-of-range input is refused', async () => {
    render(<ExpectedValueLab />);
    for (let i = 0; i < 6; i++) await type('Payoff (ticks)', i % 2 === 0 ? '10000' : '-10000', i);
    expect(screen.getByRole('status')).toHaveTextContent('Expected value: 0 ticks.');
    await type('Weight', '100', 0);
    expect(screen.getByRole('status')).toHaveTextContent('Expected value: 9,428.57 (66000/7 exactly) ticks. That is the sum of payoff times weight over the possible faces (990,000), divided by their total weight (105).');
    await type('Weight', '101', 1);
    expect(screen.getByRole('status')).toHaveTextContent('Fix the highlighted fields');
    await type('Weight', '0', 1);
    await type('Payoff (ticks)', '10001', 2);
    expect(screen.getByRole('status')).toHaveTextContent('Fix the highlighted fields');
  });

  it('spread lab and sandbox: the widest quote works, sizes above 25 and bids at the ask are refused', async () => {
    render(<QuoteSpreadLab bidTicks={1} askTicks={1_000_000} />);
    expect(screen.getByRole('status')).toHaveTextContent('Spread: 999,999 ticks');
    cleanup();
    render(<MarketSandboxLab params={{ scenarioId: 'S01', seed: 'calm-3', runSeconds: 30, bidTicks: 9_998, askTicks: 10_002, size: 25 }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Run 30 seconds' }));
    expect(screen.getByRole('status')).toHaveTextContent(/refused/);
    await type('Size (units)', '26');
    await userEvent.click(screen.getByRole('button', { name: 'Run 30 seconds' }));
    expect(screen.getByRole('status')).toHaveTextContent('Enter a whole number for the bid, the ask and the size first.');
    await type('Size (units)', '1');
    await type('Bid (ticks)', '10002');
    await userEvent.click(screen.getByRole('button', { name: 'Run 30 seconds' }));
    expect(screen.getByRole('status')).toHaveTextContent('Your bid must be below your ask.');
  });
});
