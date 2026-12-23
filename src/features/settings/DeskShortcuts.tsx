import { useEffect, useSyncExternalStore } from 'react';
import { appPreferences, type PreferencesStore } from './preferences';
import { labelShortcuts, runShortcut, shortcutFor } from './shortcuts';
import { ShortcutList } from './ShortcutList';

/**
 * Desk keyboard shortcuts (TASK-8.3.3): Alt+Shift+letter anywhere on the
 * page while a desk is shown, acting only inside `main`. Targets carry
 * `aria-keyshortcuts`, and a "Keyboard shortcuts" disclosure on the desk
 * lists them. Turned off in Settings, nothing listens.
 */
export function DeskShortcuts({ store = appPreferences() }: { readonly store?: PreferencesStore }) {
  const { shortcuts } = useSyncExternalStore(store.subscribe, store.get);
  useEffect(() => {
    const main = document.querySelector('main') ?? document.body;
    labelShortcuts(main, shortcuts);
  });
  useEffect(() => {
    if (!shortcuts) return undefined;
    const onKey = (e: KeyboardEvent) => {
      const s = shortcutFor(e);
      if (s === null) return;
      const main = document.querySelector('main') ?? document.body;
      if (runShortcut(main, s)) e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [shortcuts]);
  return (
    <details className="desk-shortcuts">
      <summary>Keyboard shortcuts</summary>
      <ShortcutList enabled={shortcuts} />
      <p className="muted">
        Turn desk shortcuts on or off in <a href="#/settings">Settings</a>.
      </p>
    </details>
  );
}
