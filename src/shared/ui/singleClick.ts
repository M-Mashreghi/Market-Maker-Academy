import type { MouseEvent } from 'react';

/**
 * Run `action` on the first click only. The second click of a double-click
 * arrives with `detail` 2 and is ignored, so it cannot place a second order or
 * press a button that has just changed its meaning. Keyboard presses have
 * `detail` 0 and always count.
 */
export function singleClick(action: () => unknown) {
  return (event: MouseEvent) => {
    if (event.detail <= 1) action();
  };
}
