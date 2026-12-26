// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createGameAdapter } from '../../app/gameAdapter';
import type { PriceTicks } from '../../core/types';
import { memoryBackend } from '../../storage/backend';
import { RiskAnnouncer } from '../account/RiskAnnouncer';
import { findMode } from '../play/modes';
import { DeskPanels } from '../play/RunScreen';
import { startRunFromId } from '../play/runSetup';
import { applyMotion, appPreferences, createPreferencesStore, DEFAULT_PREFERENCES, motionReduced, parsePreferences, PREFERENCES_KEY } from './preferences';
import { SettingsScreen } from './SettingsScreen';
import { DESK_SHORTCUTS, shortcutFor } from './shortcuts';

afterEach(cleanup);
const mode = findMode('classic');
if (mode === undefined) throw new Error('classic');
function newAdapter() {
  const run = startRunFromId('classic-00010f10ffab');
  if ('error' in run) throw new Error(run.error);
  return createGameAdapter(run.api, run.state);
}

describe('preferences (TASK-8.3.1, 8.3.3)', () => {
  it('saves motion and shortcut choices in the browser and reads damaged data as defaults', async () => {
    const backend = memoryBackend();
    const store = createPreferencesStore({ backend });
    await store.ready;
    expect(store.get()).toEqual(DEFAULT_PREFERENCES);
    const user = userEvent.setup();
    render(<SettingsScreen store={store} />);
    await user.click(screen.getByLabelText('Always reduce motion'));
    await user.click(screen.getByLabelText(/Use desk shortcuts/));
    expect(store.get()).toMatchObject({ motion: 'reduce', shortcuts: false });
    await Promise.resolve();
    expect(await backend.get(PREFERENCES_KEY)).toEqual({ schemaVersion: 1, motion: 'reduce', shortcuts: false });
    const again = createPreferencesStore({ backend });
    await again.ready;
    expect(again.get().motion).toBe('reduce');
    expect(screen.getByRole('table', { name: 'Desk shortcuts (turned off in Settings)' })).toBeInTheDocument();
    for (const bad of [null, 'x', { schemaVersion: 2, motion: 'reduce' }, { schemaVersion: 1, motion: 'spin', shortcuts: 'yes' }]) expect(parsePreferences(bad)).toEqual(DEFAULT_PREFERENCES);
  });

  it('applies reduced motion as a page attribute, from the setting or the system', () => {
    const root = document.createElement('html');
    applyMotion({ ...DEFAULT_PREFERENCES, motion: 'reduce' }, root);
    expect(root.dataset.motion).toBe('reduce');
    applyMotion(DEFAULT_PREFERENCES, root);
    expect(root.dataset.motion).toBeUndefined();
    expect([motionReduced(DEFAULT_PREFERENCES, false), motionReduced(DEFAULT_PREFERENCES, true), motionReduced({ ...DEFAULT_PREFERENCES, motion: 'reduce' }, false)]).toEqual([false, true, true]);
  });
});

describe('desk shortcuts (TASK-8.3.3)', () => {
  it('reads only Alt+Shift with a letter, never single keys or other modifiers', () => {
    const k = (over: Partial<KeyboardEvent>) => ({ altKey: true, shiftKey: true, ctrlKey: false, metaKey: false, code: 'KeyR', ...over });
    expect(shortcutFor(k({}))?.action).toBe('Play one round (10 seconds)');
    expect(shortcutFor(k({ altKey: false }))).toBeNull();
    expect(shortcutFor(k({ shiftKey: false }))).toBeNull();
    expect(shortcutFor(k({ ctrlKey: true }))).toBeNull();
    expect(shortcutFor(k({ code: 'KeyZ' }))).toBeNull();
    expect(new Set(DESK_SHORTCUTS.map((s) => s.code)).size).toBe(DESK_SHORTCUTS.length);
  });

  it('focuses the bid field and submits the quote, labels targets, lists itself, and stops when turned off', async () => {
    await appPreferences().ready;
    const adapter = newAdapter();
    const main = document.createElement('main');
    document.body.append(main);
    render(<DeskPanels adapter={adapter} mode={mode} request={null} />, { container: main });
    const bid = screen.getByLabelText('Bid price (ticks)');
    await act(async () => {
      fireEvent.keyDown(document, { code: 'KeyQ', altKey: true, shiftKey: true });
    });
    expect(document.activeElement).toBe(bid);
    expect(bid).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+Q');
    expect(screen.getByRole('button', { name: 'Submit quote' })).toHaveAttribute('aria-keyshortcuts', 'Alt+Shift+S');
    await act(async () => {
      fireEvent.keyDown(document, { code: 'KeyS', altKey: true, shiftKey: true });
    });
    expect(adapter.getView().myOrders.length).toBe(2);
    expect(within(screen.getByText('Keyboard shortcuts').closest('details') as HTMLElement).getByRole('table', { name: 'Desk shortcuts' })).toBeInTheDocument();
    cleanup();
    main.remove();
    // Turned off in Settings: the keys do nothing and the labels go away.
    appPreferences().set({ shortcuts: false });
    try {
      const off = newAdapter();
      const main2 = document.createElement('main');
      document.body.append(main2);
      render(<DeskPanels adapter={off} mode={mode} request={null} />, { container: main2 });
      const bid2 = screen.getByLabelText('Bid price (ticks)');
      await act(async () => {
        fireEvent.keyDown(document, { code: 'KeyQ', altKey: true, shiftKey: true });
      });
      expect(document.activeElement).not.toBe(bid2);
      expect(bid2).not.toHaveAttribute('aria-keyshortcuts');
      expect(screen.getByRole('table', { name: 'Desk shortcuts (turned off in Settings)' })).toBeInTheDocument();
      cleanup();
      main2.remove();
    } finally {
      appPreferences().set({ shortcuts: true });
    }
  });
});

describe('announcements without flooding (TASK-8.3.2)', () => {
  it('speaks once when a risk warning first appears and once when all clear, not on every update', () => {
    const view = newAdapter().getView();
    const nearLimit = { ...view, portfolio: { ...view.portfolio, position: 24 as typeof view.portfolio.position } };
    const { rerender } = render(<RiskAnnouncer view={view} scenario={mode.scenario} />);
    const region = screen.getByRole('status');
    expect(region).toHaveTextContent('');
    rerender(<RiskAnnouncer view={nearLimit} scenario={mode.scenario} />);
    expect(region.textContent).toMatch(/^Risk warning: /);
    const first = region.textContent;
    // A new price with the same warning says nothing new.
    rerender(<RiskAnnouncer view={{ ...nearLimit, markTicks: (nearLimit.markTicks + 1) as PriceTicks }} scenario={mode.scenario} />);
    expect(region.textContent).toBe(first);
    rerender(<RiskAnnouncer view={view} scenario={mode.scenario} />);
    expect(region).toHaveTextContent('Risk warnings cleared.');
  });
});

describe('preference changes made while storage is still opening', () => {
  it('are saved once storage opens, not dropped', async () => {
    const backend = memoryBackend();
    let open: (b: typeof backend) => void = () => undefined;
    const store = createPreferencesStore({ backend: new Promise((resolve) => { open = resolve; }) });
    store.set({ motion: 'reduce' });
    expect(store.get().motion).toBe('reduce');
    open(backend);
    await store.ready;
    await new Promise((r) => setTimeout(r, 0));
    expect(parsePreferences(await backend.get(PREFERENCES_KEY)).motion).toBe('reduce');
  });
});
