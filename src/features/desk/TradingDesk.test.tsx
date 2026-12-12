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
