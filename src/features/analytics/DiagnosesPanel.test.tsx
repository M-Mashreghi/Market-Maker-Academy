// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SHIPPED_ACADEMY } from '../../content/content';
import { DiagnosesPanel } from './DiagnosesPanel';
import { diagnose, type DiagnosticInput } from './diagnostics';

afterEach(cleanup);

const input: DiagnosticInput = {
  points: [{ at: 0, cashMinor: 0, position: 0, markTicks: 100 }, { at: 10_000, cashMinor: 0, position: 6, markTicks: 100 }, { at: 120_000, cashMinor: 0, position: 6, markTicks: 100 }],
  fills: [],
  placements: [],
  acceptedOrders: 1,
  rejections: [1, 2, 3].map((at) => ({ at: at * 1_000, code: 'POSITION_LIMIT' as const, message: 'Over the position limit.' })),
  endMs: 120_000,
  startInventory: 0,
  maxAbsInventory: 10,
};

describe('patterns panel (TASK-6.4.3, 6.4.4)', () => {
  it('shows each pattern with timed evidence, a caveat and a link to an existing lesson', () => {
    const diagnoses = diagnose(input);
    render(<DiagnosesPanel diagnoses={diagnoses} />);
    const held = screen.getByRole('region', { name: 'You held a large position for a long time' });
    expect(within(held).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['0:10: Position reached 5 or more units from the start.', '2:00: Position came back within the threshold, or the session ended.']);
    expect(within(held).getByRole('link', { name: 'Read the lesson: Quote Skew' })).toHaveAttribute('href', '#/learn/L09');
    expect(within(held).getByText(/not proof of what caused your result/)).toBeInTheDocument();
    const refused = screen.getByRole('region', { name: 'Many of your orders were refused' });
    expect(within(refused).getByRole('link', { name: /Drawdown and Position Limits/ })).toHaveAttribute('href', '#/learn/L14');
    if (!SHIPPED_ACADEMY.ok) throw new Error('academy');
    for (const d of diagnoses) expect(SHIPPED_ACADEMY.value.lessons.find((l) => l.id === d.lessonId)?.title).toBe(d.lessonTitle);
  });

  it('every lesson a rule can link to exists with that title', () => {
    if (!SHIPPED_ACADEMY.ok) throw new Error('academy');
    const titles = new Map(SHIPPED_ACADEMY.value.lessons.map((l) => [l.id, l.title]));
    const source = Object.entries({ L09: 'Quote Skew', L14: 'Drawdown and Position Limits', L10: 'Limit and Market Orders', L07: 'Spread Versus Fill Rate', L15: 'Adverse Selection' });
    for (const [id, title] of source) expect(titles.get(id)).toBe(title);
  });

  it('says plainly when no pattern was found', () => {
    render(<DiagnosesPanel diagnoses={[]} />);
    expect(screen.getByText(/None of the four checks/)).toBeInTheDocument();
  });
});
