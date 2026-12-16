// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { RunScreen } from '../play/RunScreen';

afterEach(cleanup);

async function setField(label: string, value: string) {
  const user = userEvent.setup();
  const input = screen.getByLabelText(label);
  await user.clear(input);
  if (value !== '') await user.type(input, value);
  await user.tab();
}

describe('trading desk quote problems', () => {
  it('starts with a quote that passes every check', () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    expect(screen.getByText('This quote passes every check and can be submitted.')).toBeInTheDocument();
  });

  it('shows a crossed quote before submission', async () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    await setField('Bid price (ticks)', '10002');
    expect(screen.getByText('This quote cannot be submitted yet:').closest('[role="status"]')).toHaveTextContent(
      'Crossed quote: your bid (10002) must be below your ask (10001).',
    );
  });

  it('marks an off-tick price on the field itself and in the problem list', async () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    await setField('Ask price (ticks)', '10001.5');
    const ask = screen.getByLabelText('Ask price (ticks)');
    expect(ask).toHaveAttribute('aria-invalid', 'true');
    expect(ask).toHaveAccessibleDescription(/Error: Prices are whole ticks: remove the decimal part\./);
    expect(screen.getByText('Ask: Prices are whole ticks: remove the decimal part.')).toBeInTheDocument();
  });

  it('shows an ask larger than free inventory', async () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    await setField('Size (units)', '11');
    expect(screen.getByText('Not enough free inventory for the ask: you have 10 units free.')).toBeInTheDocument();
  });
});

describe('submitting a quote', () => {
  it('sends exactly the displayed prices and size and lists the open orders', async () => {
    const user = userEvent.setup();
    render(<RunScreen runId="classic-00010f10ffab" />);
    await setField('Bid price (ticks)', '9995');
    await setField('Ask price (ticks)', '10006');
    await setField('Size (units)', '4');
    await user.click(screen.getByRole('button', { name: 'Submit quote' }));
    expect(screen.getByText(/Quote placed: buy 4 at 9995 ticks and sell 4 at 10006 ticks\./)).toBeInTheDocument();
    const open = screen.getByRole('region', { name: 'Your open orders' });
    expect(open).toHaveTextContent('Buy 4 of 4 at 9995 ticks');
    expect(open).toHaveTextContent('Sell 4 of 4 at 10006 ticks');
    expect(screen.getByRole('region', { name: 'Market depth' })).toHaveTextContent('9995 ticks for 4 units');
  });

  it('disables Submit while the quote has a problem', async () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    expect(screen.getByRole('button', { name: 'Submit quote' })).toBeEnabled();
    await setField('Bid price (ticks)', '10002');
    expect(screen.getByRole('button', { name: 'Submit quote' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Submit quote' })).toHaveAccessibleDescription(/Crossed quote/);
  });

  it('reserves free inventory across quotes and blocks the next one before submission', async () => {
    const user = userEvent.setup();
    render(<RunScreen runId="classic-00010f10ffab" />);
    await setField('Size (units)', '8');
    await user.click(screen.getByRole('button', { name: 'Submit quote' }));
    await setField('Size (units)', '3');
    expect(screen.getByText('Not enough free inventory for the ask: you have 2 units free.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit quote' })).toBeDisabled();
  });
});

describe('canceling orders', () => {
  it('cancels one order or all of them and releases what they reserved', async () => {
    const user = userEvent.setup();
    render(<RunScreen runId="classic-00010f10ffab" />);
    await user.click(screen.getByRole('button', { name: 'Submit quote' }));
    const account = screen.getByRole('region', { name: 'Your account' });
    expect(account).toHaveTextContent('reserved by open buy orders');
    await user.click(screen.getByRole('button', { name: 'Cancel order q1-bid' }));
    expect(screen.getByText('Canceled q1-bid.')).toBeInTheDocument();
    expect(account).not.toHaveTextContent('reserved by open buy orders');
    await user.click(screen.getByRole('button', { name: 'Cancel order q1-ask' }));
    expect(screen.getByText('No open orders.')).toBeInTheDocument();
  });
});
