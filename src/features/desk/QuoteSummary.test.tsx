// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RunScreen } from '../play/RunScreen';

afterEach(cleanup);

describe('Quote check on a live run', () => {
  it('shows midpoint, spread, skew and projected exposure for the starting quote', () => {
    // At simulated time 0 no other trader has quoted yet, so the book is empty
    // and the editor starts 1 tick either side of the scenario's starting mid.
    render(<RunScreen runId="classic-00010f10ffab" />);
    const check = screen.getByRole('region', { name: 'Quote check' });
    expect(check).toHaveTextContent('Market midpointNot available: one side of the book is empty');
    expect(check).toHaveTextContent('Your midpoint10000 ticks');
    expect(check).toHaveTextContent('Your spread2 ticks');
    expect(check).toHaveTextContent('Skew from marketNot available');
    expect(check).toHaveTextContent('Cash the bid reserves$99.99 of $10,000.00 free');
    expect(check).toHaveTextContent('Position if your bid fills11 units (limit 25)');
    expect(check).toHaveTextContent('Position if your ask fills9 units (lowest allowed 0)');
  });
});
