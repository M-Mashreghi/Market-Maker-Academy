// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import golden from './fixtures/metrics-golden.json';
import { metricsOf, type MetricsInput } from './metrics';
import { MetricsPanel } from './MetricsPanel';

afterEach(cleanup);
const row = (name: string) => screen.getByRole('rowheader', { name }).closest('tr') as HTMLElement;

describe('measures panel (TASK-6.2)', () => {
  it('shows each value with its definition', () => {
    render(<MetricsPanel metrics={metricsOf(golden.input as MetricsInput)} />);
    expect(screen.getByRole('table', { name: 'Each measure, its value and how it is computed' })).toBeInTheDocument();
    expect(row('Largest fall in equity')).toHaveTextContent('0.31 (1.0% of the high), from 0:11 to 0:12');
    expect(row('Fill ratio')).toHaveTextContent('85.7% (12 of 14 units)');
    expect(row('Fill ratio')).toHaveTextContent('refused orders do not');
    expect(row('Markout after 5 s')).toHaveTextContent('+1.75 ticks per fill, +$2.40 in total over 4 fills');
    expect(row('Markout after 10 s')).toHaveTextContent('; 1 too close to the end');
    expect(within(row('Markout after 30 s')).getByText(/^Not available: Every fill came less than 30 s before the end/)).toBeInTheDocument();
    expect(row('Realized result')).toHaveTextContent('+$1.30');
    expect(row('Open units at the final price')).toHaveTextContent('+$0.60');
    expect(row('Fees')).toHaveTextContent('-$0.04');
    expect(row('Profit or loss')).toHaveTextContent('+$1.86');
  });

  it('says why a measure is missing instead of showing zero', () => {
    const input = { ...(golden.input as MetricsInput), fills: [], acceptedOrders: 0, acceptedQuantity: 0 };
    render(<MetricsPanel metrics={metricsOf(input)} />);
    expect(row('Fill ratio')).toHaveTextContent('Not available: No order was accepted, so there is nothing to divide by.');
    expect(row('Markout after 1 s')).toHaveTextContent('Not available: No order of yours traded.');
  });
});
