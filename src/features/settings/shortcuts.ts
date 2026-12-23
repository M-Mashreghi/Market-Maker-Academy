/**
 * Keyboard shortcuts (TASK-8.3.3). Desk shortcuts use Alt+Shift with a
 * letter, so they never fire while typing a price and never take a single
 * character key (WCAG 2.1.4); they can be turned off in Settings. Keys that
 * belong to one control (arrows on a chart, Escape on tips) always work while
 * that control has focus. This list is the one shown on the desk and in
 * Settings, and the one the keydown handler uses.
 */
export interface DeskShortcut {
  /** KeyboardEvent.code, so the key is the same on every layout and with Alt held on a Mac. */
  readonly code: string;
  /** As written for people and in aria-keyshortcuts. */
  readonly keys: string;
  readonly action: string;
  /** What the shortcut presses or focuses on the desk. */
  readonly target: { readonly kind: 'button'; readonly names: readonly string[] } | { readonly kind: 'focus'; readonly label: string };
}

export const DESK_SHORTCUTS: readonly DeskShortcut[] = [
  { code: 'KeyQ', keys: 'Alt+Shift+Q', action: 'Go to the bid price field', target: { kind: 'focus', label: 'Bid price (ticks)' } },
  { code: 'KeyS', keys: 'Alt+Shift+S', action: 'Submit the quote', target: { kind: 'button', names: ['Submit quote'] } },
  { code: 'KeyR', keys: 'Alt+Shift+R', action: 'Play one round (10 seconds)', target: { kind: 'button', names: ['Play one round'] } },
  { code: 'KeyP', keys: 'Alt+Shift+P', action: 'Start, pause or resume the clock', target: { kind: 'button', names: ['Start the clock', 'Run the clock', 'Pause', 'Resume'] } },
];

/** Keys that work on one focused control. */
export const CONTROL_KEYS: readonly { readonly keys: string; readonly where: string; readonly action: string }[] = [
  { keys: 'Tab, Shift+Tab', where: 'Everywhere', action: 'Move between controls; the first stop is "Skip to main content".' },
  { keys: 'Enter, Space', where: 'Buttons and links', action: 'Press the button or follow the link.' },
  { keys: 'Up, Down', where: 'Price and size fields', action: 'Add or take away one tick or unit.' },
  { keys: 'Left, Right, Home, End', where: 'Price history chart', action: 'Read one moment at a time, or jump to the start or end.' },
  { keys: 'Left, Right, Home, End', where: 'Replay position and the fill slider on the debrief', action: 'Step one event or fill at a time, or jump to the first or last.' },
  { keys: 'Escape', where: 'Tips and term definitions', action: 'Close them and return focus.' },
];

/** The shortcut a keydown means, or null. Ignores keys without exactly Alt+Shift. */
export function shortcutFor(e: Pick<KeyboardEvent, 'altKey' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'code'>): DeskShortcut | null {
  if (!e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey) return null;
  return DESK_SHORTCUTS.find((s) => s.code === e.code) ?? null;
}

/** Runs a shortcut inside the desk root: presses the enabled button or focuses the field. Returns false when there is nothing to act on. */
export function runShortcut(root: HTMLElement, s: DeskShortcut): boolean {
  const el = targetOf(root, s);
  if (el === null) return false;
  if (s.target.kind === 'focus') {
    el.focus();
    if (el instanceof HTMLInputElement) el.select();
    return true;
  }
  if (el instanceof HTMLButtonElement && el.disabled) return false;
  el.click();
  return true;
}

/** The element a shortcut acts on inside the root, if it is there now. */
function targetOf(root: HTMLElement, s: DeskShortcut): HTMLElement | null {
  if (s.target.kind === 'focus') {
    const want = s.target.label;
    const label = [...root.querySelectorAll('label')].find((l) => l.textContent?.trim() === want);
    return label?.htmlFor ? root.ownerDocument.getElementById(label.htmlFor) : null;
  }
  const names = s.target.names;
  return [...root.querySelectorAll('button')].find((b) => names.includes(b.textContent?.trim() ?? '')) ?? null;
}

/** Writes `aria-keyshortcuts` on each target that is present, or removes it when shortcuts are off, so screen readers announce them. */
export function labelShortcuts(root: HTMLElement, enabled: boolean): void {
  for (const s of DESK_SHORTCUTS) {
    const el = targetOf(root, s);
    if (el === null) continue;
    if (enabled) el.setAttribute('aria-keyshortcuts', s.keys);
    else el.removeAttribute('aria-keyshortcuts');
  }
}
