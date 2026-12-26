/**
 * Display preferences (TASK-8.3): motion and keyboard shortcuts. Stored in the
 * browser under the key `preferences`, read and written only by the UI. They
 * change how things look and which keys work, never what the engine does:
 * `src/core` does not import this module (a test checks).
 */
import { memoryBackend, openBestBackend, type StorageBackend } from '../../storage/backend';

export type MotionPreference = 'system' | 'reduce';

export interface Preferences {
  readonly schemaVersion: 1;
  /** 'system' follows the operating system setting; 'reduce' always turns motion off. */
  readonly motion: MotionPreference;
  /** Desk shortcuts with Alt+Shift; component keys (arrows, Escape) always work. */
  readonly shortcuts: boolean;
}

export const PREFERENCES_KEY = 'preferences';
export const DEFAULT_PREFERENCES: Preferences = Object.freeze({ schemaVersion: 1, motion: 'system', shortcuts: true });

export function parsePreferences(raw: unknown): Preferences {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_PREFERENCES;
  const r = raw as Record<string, unknown>;
  if (r.schemaVersion !== 1) return DEFAULT_PREFERENCES;
  return {
    schemaVersion: 1,
    motion: r.motion === 'reduce' ? 'reduce' : 'system',
    shortcuts: typeof r.shortcuts === 'boolean' ? r.shortcuts : true,
  };
}

export interface PreferencesStore {
  readonly ready: Promise<void>;
  get(): Preferences;
  set(change: Partial<Omit<Preferences, 'schemaVersion'>>): void;
  subscribe(listener: () => void): () => void;
}

export function createPreferencesStore(options: { readonly backend?: Promise<StorageBackend> | StorageBackend } = {}): PreferencesStore {
  let current = DEFAULT_PREFERENCES;
  let backend: StorageBackend | null = null;
  const listeners = new Set<() => void>();
  const changed = () => {
    for (const l of listeners) l();
  };
  const ready = (async () => {
    backend = await Promise.resolve(options.backend ?? openBestBackend()).catch(() => memoryBackend());
    try {
      current = parsePreferences(await backend.get(PREFERENCES_KEY));
    } catch {
      current = DEFAULT_PREFERENCES;
    }
    changed();
  })();
  return {
    ready,
    get: () => current,
    set(change) {
      current = parsePreferences({ ...current, ...change });
      changed();
      // A change made before storage has opened is saved once it opens (it used to be dropped).
      const value = current;
      void ready.then(() => backend?.set(PREFERENCES_KEY, value)).catch(() => undefined);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

let shared: PreferencesStore | null = null;
export function appPreferences(): PreferencesStore {
  shared ??= createPreferencesStore();
  return shared;
}

/** True when motion should be off: the player chose it, or the system asks for it. */
export function motionReduced(p: Preferences, systemReduces: boolean): boolean {
  return p.motion === 'reduce' || systemReduces;
}

/** Mirrors the motion preference onto `<html data-motion>`, which the stylesheet uses. */
export function applyMotion(p: Preferences, root: HTMLElement = document.documentElement): void {
  if (p.motion === 'reduce') root.dataset.motion = 'reduce';
  else delete root.dataset.motion;
}
