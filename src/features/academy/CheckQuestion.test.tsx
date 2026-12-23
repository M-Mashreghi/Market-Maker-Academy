// @vitest-environment jsdom
/** Accessibility of the hint and review flows (TASK-5.7.6). */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { SHIPPED_ACADEMY } from '../../content/content';
import { createMemoryProgress } from '../../content/progress';
import { channelFor, CheckQuestion } from './CheckQuestion';

afterEach(cleanup);
if (!SHIPPED_ACADEMY.ok) throw new Error(SHIPPED_ACADEMY.problems.join('\n'));
const { questions } = SHIPPED_ACADEMY.value;
const question = (id: string) => {
  const q = questions.get(id);
  if (q === undefined) throw new Error(id);
  return q;
};

describe('check question accessibility (TASK-5.7.6)', () => {
  it('hints: a named button, a labelled list, and focus on the list when the last hint removes the button', async () => {
    const user = userEvent.setup();
    render(<CheckQuestion channel={channelFor(question('Q026'))} store={createMemoryProgress()} />);
    expect(screen.queryByRole('list', { name: 'Hints' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Show a hint' }));
    const list = screen.getByRole('list', { name: 'Hints' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    // Focus stays on the button while more hints remain.
    expect(screen.getByRole('button', { name: 'Show another hint' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /hint/ })).toBeNull();
    expect(list).toHaveFocus();
  });

  it('review: the result is announced in a status region, names right and wrong options in words, and the explanation follows only after checking', async () => {
    const user = userEvent.setup();
    const q = question('Q011');
    if (q.type !== 'single_select') throw new Error('Q011');
    render(<CheckQuestion channel={channelFor(q)} store={createMemoryProgress()} />);
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();
    expect(document.body).not.toHaveTextContent(q.explanation);
    expect(screen.getByRole('group', { name: q.prompt })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check answer' })).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: '8 units' }));
    await user.click(screen.getByRole('button', { name: 'Check answer' }));
    expect(status).toHaveTextContent('Not quite.');
    expect(status).toHaveTextContent(q.explanation);
    // Right and chosen options are named in text, not colour alone.
    expect(status).toHaveTextContent('8 units You chose it, but it is not right.');
    expect(status).toHaveTextContent('1 unit You did not choose it, but it is right.');
  });

  it('numeric entry: the field is labelled with its unit, invalid text gets a message tied to the field, and long input stops at the limit', async () => {
    const user = userEvent.setup();
    render(<CheckQuestion channel={channelFor(question('Q026'))} store={createMemoryProgress()} />);
    const field = screen.getByRole('textbox', { name: 'Your answer (ticks)' });
    await user.type(field, 'abc');
    const message = screen.getByText('Enter a number, such as 12 or 0.5.');
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(field.getAttribute('aria-describedby') ?? '').toContain(message.id);
    await user.clear(field);
    await user.type(field, '1'.repeat(50));
    expect((field as HTMLInputElement).value.length).toBeLessThanOrEqual(32);
  });
});
