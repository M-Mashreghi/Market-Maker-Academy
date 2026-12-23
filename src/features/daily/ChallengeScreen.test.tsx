// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { CopyField } from '../share/CopyField';
import { challengeCode } from './challengeCode';
import { ChallengeScreen } from './ChallengeScreen';

afterEach(cleanup);

describe('challenge screen (TASK-7.2)', () => {
  it('opens the same market and says the link carries no score (7.2.4)', () => {
    const code = challengeCode('inventory', 1, 'd202612244548d4');
    render(<ChallengeScreen code={code} />);
    expect(screen.getByRole('heading', { name: 'Inventory Trap' })).toBeInTheDocument();
    expect(screen.getByText(/the daily challenge of 2026-12-24 \(UTC\)/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Play this challenge' })).toHaveAttribute('href', '#/play/inventory-d202612244548d4');
    expect(screen.getByText(/carries no score, name or progress/)).toBeInTheDocument();
    expect(screen.getByLabelText('Challenge link')).toHaveValue(`http://localhost:3000/#/challenge/${code}`);
    expect(document.body.textContent).not.toMatch(/\$\s?\d|P&L|score of/);
  });

  it('warns when the scenario version differs, and explains a bad code', () => {
    render(<ChallengeScreen code={challengeCode('classic', 1, '00010f10ffab')} />);
    expect(screen.getByText(/made for scenario version 1; this app has version 2/)).toBeInTheDocument();
    cleanup();
    render(<ChallengeScreen code="c1_classic_2_00010f10ffab_000000" />);
    expect(screen.getByText(/cannot be opened: This code was mistyped or changed/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to the daily challenge' })).toHaveAttribute('href', '#/daily');
  });

  it('copy falls back to selecting the text when the clipboard is blocked (7.5.5)', async () => {
    const user = userEvent.setup();
    render(<CopyField label="Challenge link" value="https://x/#/challenge/c" copy={() => Promise.reject(new Error('blocked'))} />);
    await user.click(screen.getByRole('button', { name: 'Copy challenge link' }));
    expect(await screen.findByText(/the text is selected, so copy it/)).toBeInTheDocument();
    expect(screen.getByLabelText('Challenge link')).toHaveFocus();
  });
});
