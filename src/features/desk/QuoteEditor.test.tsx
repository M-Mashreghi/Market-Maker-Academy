// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { QuoteDraft } from './quote';
import { QuoteEditor } from './QuoteEditor';

afterEach(cleanup);

function Harness({ start }: { readonly start: QuoteDraft }) {
  const [draft, setDraft] = useState(start);
  return <QuoteEditor draft={draft} onChange={setDraft} />;
}

describe('QuoteEditor', () => {
  it('has labelled bid, ask and size inputs with their units', () => {
    render(<Harness start={{ bid: '9999', ask: '10001', size: '1' }} />);
    expect(screen.getByLabelText('Bid price (ticks)')).toHaveValue('9999');
    expect(screen.getByLabelText('Ask price (ticks)')).toHaveValue('10001');
    expect(screen.getByLabelText('Size (units)')).toHaveValue('1');
  });

  it('widens, narrows and shifts the quote with buttons', async () => {
    const user = userEvent.setup();
    render(<Harness start={{ bid: '100', ask: '104', size: '1' }} />);
    const bid = screen.getByLabelText('Bid price (ticks)');
    const ask = screen.getByLabelText('Ask price (ticks)');
    await user.click(screen.getByRole('button', { name: 'Widen spread' }));
    expect([bid, ask].map((e) => (e as HTMLInputElement).value)).toEqual(['99', '105']);
    await user.click(screen.getByRole('button', { name: 'Narrow spread' }));
    await user.click(screen.getByRole('button', { name: 'Narrow spread' }));
    expect([bid, ask].map((e) => (e as HTMLInputElement).value)).toEqual(['101', '103']);
    await user.click(screen.getByRole('button', { name: 'Shift up 1 tick' }));
    expect([bid, ask].map((e) => (e as HTMLInputElement).value)).toEqual(['102', '104']);
    await user.click(screen.getByRole('button', { name: 'Shift down 1 tick' }));
    expect([bid, ask].map((e) => (e as HTMLInputElement).value)).toEqual(['101', '103']);
  });

  it('disables the adjust buttons while a price is not a whole number', async () => {
    const user = userEvent.setup();
    render(<Harness start={{ bid: '100', ask: '104', size: '1' }} />);
    await user.clear(screen.getByLabelText('Bid price (ticks)'));
    await user.type(screen.getByLabelText('Bid price (ticks)'), '100.5');
    for (const name of ['Widen spread', 'Narrow spread', 'Shift up 1 tick', 'Shift down 1 tick']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }
  });
});
