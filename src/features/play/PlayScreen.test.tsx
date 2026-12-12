// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { PlayScreen } from './PlayScreen';

afterEach(cleanup);

describe('PlayScreen mode cards', () => {
  it('offers the three modes as one labelled radio group with Classic selected', () => {
    render(<PlayScreen />);
    const group = screen.getByRole('group', { name: 'Choose a game mode' });
    const radios = screen.getAllByRole('radio');
    expect(group).toContainElement(radios[0] ?? null);
    expect(radios.map((r) => r.getAttribute('value'))).toEqual(['classic', 'storm', 'informed']);
    expect(screen.getByRole('radio', { name: /^Classic/ })).toBeChecked();
  });

  it('changes the selection with the arrow keys and with a click', async () => {
    const user = userEvent.setup();
    render(<PlayScreen />);
    await user.click(screen.getByRole('radio', { name: /^Classic/ }));
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('radio', { name: /^Volatility Storm/ })).toBeChecked();
    await user.click(screen.getByText('Informed Traders'));
    expect(screen.getByRole('radio', { name: /^Informed Traders/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /^Classic/ })).not.toBeChecked();
  });
});
