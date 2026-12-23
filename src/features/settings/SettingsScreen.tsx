import { useSyncExternalStore } from 'react';
import { Panel } from '../../shared/ui';
import { appPreferences, type PreferencesStore } from './preferences';
import { DataPanel } from './DataPanel';
import { ShortcutList } from './ShortcutList';

/** Motion and keyboard preferences (TASK-8.3). Saved in this browser; they never change results. */
export function SettingsScreen({ store = appPreferences() }: { readonly store?: PreferencesStore }) {
  const prefs = useSyncExternalStore(store.subscribe, store.get);
  return (
    <>
      <p>These choices are saved in this browser only. They change how the app looks and which keys work, never a market or a result.</p>
      <Panel title="Motion">
        <fieldset>
          <legend>Animations and moving effects</legend>
          <label>
            <input type="radio" name="motion" checked={prefs.motion === 'system'} onChange={() => store.set({ motion: 'system' })} /> Follow my system setting
          </label>
          <br />
          <label>
            <input type="radio" name="motion" checked={prefs.motion === 'reduce'} onChange={() => store.set({ motion: 'reduce' })} /> Always reduce motion
          </label>
        </fieldset>
        <p className="muted">
          Reduced motion turns off transitions and smooth scrolling. The session clock never runs unless you start it, and Pause stops it at any time; the replay plays only when you press Play.
        </p>
      </Panel>
      <Panel title="Keyboard">
        <label>
          <input type="checkbox" checked={prefs.shortcuts} onChange={(e) => store.set({ shortcuts: e.target.checked })} /> Use desk shortcuts (Alt+Shift with a letter)
        </label>
        <ShortcutList enabled={prefs.shortcuts} />
      </Panel>
      <DataPanel />
    </>
  );
}
