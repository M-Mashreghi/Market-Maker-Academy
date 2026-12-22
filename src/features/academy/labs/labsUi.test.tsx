// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { ExpectedValueLab } from './ExpectedValueLab';
import { OrderTraceLab } from './OrderTraceLab';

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
    expect(screen.getByRole('status')).toHaveTextContent('The customer sold 12 units');
    expect(screen.getByRole('status')).toHaveTextContent('the other 3 units expired unfilled');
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
