// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createOfflineStore, offlineMessage, type WorkerContainer, type WorkerLike, type WorkerRegistrationLike } from './offline';
import { OfflineNotice } from './OfflineNotice';

afterEach(cleanup);

function fakeWorker(state = 'installing') {
  const listeners: (() => void)[] = [];
  const sent: unknown[] = [];
  const worker = {
    state,
    postMessage: (m: unknown) => sent.push(m),
    addEventListener: (_t: 'statechange', l: () => void) => listeners.push(l),
    become(next: string) {
      worker.state = next;
      for (const l of listeners) l();
    },
    sent,
  };
  return worker;
}

function fakeContainer(controlled: boolean, reg: Partial<WorkerRegistrationLike>) {
  const changes: (() => void)[] = [];
  const updates: (() => void)[] = [];
  const registration: WorkerRegistrationLike = { installing: null, waiting: null, active: null, addEventListener: (_t, l) => updates.push(l), ...reg };
  const container: WorkerContainer & { takeOver(): void; registered: string[] } = {
    controller: controlled ? {} : null,
    registered: [],
    register: async (url) => {
      container.registered.push(url);
      return registration;
    },
    addEventListener: (_t, l) => changes.push(l),
    takeOver: () => changes.forEach((l) => l()),
  };
  return { container, registration, updates };
}

const flush = () => act(async () => {});

describe('offline support (TASK-8.4)', () => {
  it('first visit: saving, then ready offline, said once', async () => {
    const installing = fakeWorker();
    const { container } = fakeContainer(false, { installing: installing as unknown as WorkerLike });
    let online = true;
    const onlineListeners: (() => void)[] = [];
    const store = createOfflineStore({ container, online: () => online, onOnlineChange: (l) => onlineListeners.push(l), reload: () => undefined });
    render(<OfflineNotice store={store} />);
    await flush();
    expect(container.registered).toEqual(['./sw.js']);
    expect(store.get().support).toBe('saving');
    // Offline before the save finished: the honest first-load warning.
    online = false;
    act(() => onlineListeners.forEach((l) => l()));
    expect(screen.getByRole('status')).toHaveTextContent(/has not finished saving itself for offline use/);
    online = true;
    act(() => onlineListeners.forEach((l) => l()));
    act(() => installing.become('installed'));
    expect(screen.getByRole('status')).toHaveTextContent('Ready to work offline: the app is saved in this browser.');
    online = false;
    act(() => onlineListeners.forEach((l) => l()));
    expect(screen.getByRole('status')).toHaveTextContent(/You are offline\. Everything here still works/);
  });

  it('a new deployment waits, offers Reload to update, then activates and reloads once', async () => {
    const waiting = fakeWorker('installed');
    const { container } = fakeContainer(true, { waiting: waiting as unknown as WorkerLike, active: fakeWorker('activated') as unknown as WorkerLike });
    let reloads = 0;
    const store = createOfflineStore({ container, online: () => true, onOnlineChange: () => undefined, reload: () => (reloads += 1) });
    const user = userEvent.setup();
    render(<OfflineNotice store={store} />);
    await flush();
    expect(screen.getByRole('status')).toHaveTextContent(/A new version of Market Maker Academy is ready\. Reloading ends a session that is still running/);
    await user.click(screen.getByRole('button', { name: 'Reload to update' }));
    expect(waiting.sent).toEqual(['SKIP_WAITING']);
    container.takeOver();
    container.takeOver();
    expect(reloads).toBe(1);
  });

  it('an update found while the page is open is offered too; no worker support says nothing until offline', async () => {
    const { container, registration, updates } = fakeContainer(true, { active: fakeWorker('activated') as unknown as WorkerLike });
    const store = createOfflineStore({ container, online: () => true, onOnlineChange: () => undefined, reload: () => undefined });
    await flush();
    expect(store.get().support).toBe('ready');
    const next = fakeWorker();
    (registration as { installing: unknown }).installing = next;
    updates.forEach((l) => l());
    next.become('installed');
    expect(store.get().support).toBe('update');
    const none = createOfflineStore({ container: null, online: () => true, onOnlineChange: () => undefined, reload: () => undefined });
    expect(offlineMessage(none.get())).toBeNull();
    expect(offlineMessage({ ...none.get(), online: false })).toMatch(/cannot save the app for offline use/);
  });
});
