// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { DataPanel } from './DataPanel';

afterEach(cleanup);

describe('Your data in this browser (TASK-8.6.2, 8.6.5)', () => {
  it('says what is kept and that nothing is sent, and deletes everything only after confirmation', async () => {
    const user = userEvent.setup();
    let erased = 0;
    let reloaded = 0;
    render(<DataPanel erase={async () => (erased++, { database: 'deleted', caches: 1, workers: 1 })} reload={() => reloaded++} />);
    expect(screen.getByText(/no account, no sign-in, no tracking and no analytics/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'My progress' }).getAttribute('href')).toBe('#/stats');
    await user.click(screen.getByRole('button', { name: 'Delete all data in this browser' }));
    expect(screen.getByRole('alertdialog').textContent).toContain('This cannot be undone.');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(erased).toBe(0);
    await user.click(screen.getByRole('button', { name: 'Delete all data in this browser' }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete everything' }));
    expect(erased).toBe(1);
    expect(reloaded).toBe(1);
  });

  it('says so when the browser refuses, and does not reload as if it had worked', async () => {
    const user = userEvent.setup();
    let reloaded = 0;
    render(<DataPanel erase={async () => ({ database: 'failed', caches: 0, workers: 0 })} reload={() => reloaded++} />);
    await user.click(screen.getByRole('button', { name: 'Delete all data in this browser' }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete everything' }));
    expect(await screen.findByText(/The browser did not delete the saved data/)).toBeTruthy();
    expect(reloaded).toBe(0);
  });
});
