// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '../../core/sim';
import { RunScreen } from './RunScreen';

afterEach(cleanup);

describe('RunScreen', () => {
  it('opens round 1 of the linked run and shows its record and real starting state', () => {
    render(<RunScreen runId="classic-00010f10ffab" />);
    expect(screen.getAllByRole('status')[0]).toHaveTextContent('Classic: round 1 is ready.');
    const record = screen.getByRole('region', { name: 'Run record' });
    expect(record).toHaveTextContent('S01, version 2');
    expect(record).toHaveTextContent(ENGINE_VERSION);
    expect(record).toHaveTextContent('00010f10ffab');
    const account = screen.getByRole('region', { name: 'Your account' });
    expect(account).toHaveTextContent('$10,000.00');
    expect(account).toHaveTextContent('10 units');
    expect(screen.getByRole('region', { name: 'Market depth' })).toHaveTextContent(/No buy orders/);
  });

  it('shows the same market for the same link', () => {
    const { container: a } = render(<RunScreen runId="storm-0123456789ab" />);
    const first = a.textContent;
    cleanup();
    const { container: b } = render(<RunScreen runId="storm-0123456789ab" />);
    expect(b.textContent).toBe(first);
  });

  it('explains a malformed link and offers a new run', () => {
    render(<RunScreen runId="poker-0123456789ab" />);
    expect(screen.getByText('poker-0123456789ab').tagName).toBe('CODE');
    expect(screen.getByRole('status')).toHaveTextContent(/game mode that does not exist/);
    expect(screen.getByRole('link', { name: 'Start a new run' })).toHaveAttribute('href', '#/play');
  });
});
