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
  return <QuoteEditor marketMid={null} draft={draft} onChange={setDraft} />;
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

describe('QuoteEditor keyboard and exact parsing', () => {
  it('changes prices and size with the arrow and page keys', async () => {
    const user = userEvent.setup();
    render(<Harness start={{ bid: '100', ask: '104', size: '2' }} />);
    const bid = screen.getByLabelText('Bid price (ticks)');
    await user.click(bid);
    await user.keyboard('{ArrowUp}{ArrowUp}{ArrowDown}');
    expect(bid).toHaveValue('101');
    await user.keyboard('{PageDown}');
    expect(bid).toHaveValue('91');
    const size = screen.getByLabelText('Size (units)');
    await user.click(size);
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(size).toHaveValue('1');
  });

  it('normalizes a valid entry on blur so the field shows the exact number used', async () => {
    const user = userEvent.setup();
    render(<Harness start={{ bid: '100', ask: '104', size: '2' }} />);
    const bid = screen.getByLabelText('Bid price (ticks)');
    await user.clear(bid);
    await user.type(bid, ' 0099 ');
    await user.tab();
    expect(bid).toHaveValue('99');
  });

  it.each([
    ['decimal point', '99.5', /Prices are whole ticks/],
    ['decimal comma', '99,5', /Prices are whole ticks/],
    ['exponent', '1e2', /digits only/],
    ['hex', '0x63', /digits only/],
    ['plus sign', '+99', /digits only/],
    ['grouping', '9 999', /digits only/],
    ['full-width digits', String.fromCharCode(0xff19, 0xff19), /digits only/],
    ['Arabic-Indic digits', String.fromCharCode(0x669, 0x669), /digits only/],
    ['negative', '-5', /Out of range/],
    ['unsafe integer', '9007199254740993', /Out of range/],
  ])('rejects %s without changing the value', async (_name, raw, message) => {
    const user = userEvent.setup();
    render(<Harness start={{ bid: '100', ask: '104', size: '2' }} />);
    const bid = screen.getByLabelText('Bid price (ticks)');
    await user.clear(bid);
    await user.type(bid, raw);
    await user.tab();
    expect(bid).toHaveValue(raw);
    expect(bid).toHaveAttribute('aria-invalid', 'true');
    expect(bid).toHaveAccessibleDescription(message);
    await user.click(bid);
    await user.keyboard('{ArrowUp}');
    expect(bid).toHaveValue(raw);
  });
});
