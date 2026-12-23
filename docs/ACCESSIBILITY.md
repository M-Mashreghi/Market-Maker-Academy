# Accessibility and inclusive game design contract

- Target WCAG 2.2 AA on the key flows: landing -> guest play -> quote -> report, lessons -> exercise and exams -> review.
- Fully keyboard-operable navigation, visible focus, sufficient hit-target sizes, text labels for all financial inputs, and actionable invalid states.
- Explicit signs and text for gains/losses and buy/sell; do not rely on red/green color alone.
- Chart has accessible text summary and tabular event data; dynamic order book changes do not overwhelm announcements.
- Respect reduced-motion, pause controls and screen-reader announcements. Animation speed must not change trading results.
- Provide text equivalents for visual/animated tutorial interactions and avoid mandatory drag gestures.
- Responsive UI allows chart and quote controls to stack without hiding risk exposure or order status.
- All player-facing content is English. Use consistent numeric input semantics independent from browser locale.
- Verify with keyboard-only and screen reader/manual accessibility checks; automated lint is not sufficient.

## Audit record (TASK-8.2)

**Automated (every `npm run test:e2e`).** `e2e/accessibility.spec.ts` runs axe-core (`@axe-core/playwright`, MPL-2.0, a dev dependency only) with the WCAG 2.0, 2.1 and 2.2 A and AA rule sets on: home, Play, a live run, the Academy, a lesson, Scenarios, Exams, a quiz, the daily challenge, My progress, Settings and the not-found page, plus the end-of-run screen, the debrief and the replay. Each runs in the light and dark color schemes; the run, lesson, quiz and daily pages run again at 360 px with touch. Zero violations are allowed. Axe checks contrast, names, labels, roles, landmarks, heading and list structure, ARIA use and target sizes; it cannot judge whether wording is clear or whether the reading order makes sense, so the next two checks cover those.

**Keyboard path (8.2.1, 8.2.3).** `e2e/keyboard-path.spec.ts` goes from the home page to a seeded Classic run, enters bid, ask and size, is refused for an invalid size (`aria-invalid` with the message tied to the field), submits, ends the session, opens the debrief and the replay, using only Tab, Shift+Tab, Enter, Space and typing. Every stop must show a focus outline of at least 2 px, and the quote fields are reached in reading order. `e2e/smoke.spec.ts` checks the skip link is the first stop; `e2e/navigation.spec.ts` checks the primary navigation order.

**Phone layout (8.2.2).** Below 64rem the desk starts with a summary: position, profit or loss with sign and the word gain, loss or even, and the number of risk warnings. It is not sticky, because with doubled text a fixed strip covered the focused control (found by the 320 px, 200% text test; WCAG 2.4.11). Its "Desk sections" buttons move focus to the account, quote, open orders, depth, chart and event log panels (buttons, not `#` links, because the app uses hash routes). Controls are at least 44 px tall; nothing scrolls sideways at 320 px (`e2e/english-layout.spec.ts`).

**Gains and losses without color (8.2.4).** Every signed amount is written with `+` or `-` (`signedUsd`), the summary strip adds "(gain)", "(loss)" or "(even)", buy and sell are words in every table and message, and chart markers differ by shape (up and down triangles), not only color. The green and red tokens pass AA contrast on both schemes (checked by axe on the strip).

**Still manual.** A screen reader pass (NVDA with Firefox, VoiceOver with Safari) over the same path is recommended before a release and is listed in docs/RELEASE_GATES.md; it has not been done by a person in this repository.

## Motion, announcements, shortcuts and reading order (TASK-8.3)

- **Motion.** The stylesheet turns off animations, transitions and smooth scrolling under `prefers-reduced-motion: reduce`, and the same when Settings → Motion is "Always reduce motion" (`<html data-motion="reduce">`, saved in the browser under `preferences`). Nothing moves on its own: the session clock runs only after Start and stops on Pause, and the replay plays only after Play. `src/core` never reads preferences, media queries or the page (a test scans it), so motion cannot change a result.
- **Announcements.** One polite status per change that matters: the round report (quiet rounds are shown but not announced while the clock runs), quote placed or refused, copy and share results, and a risk warning once when it first appears and once when all clear (`RiskAnnouncer`). Prices and the book are never announced on each tick.
- **Shortcuts.** Desk shortcuts are Alt+Shift with a letter (Q bid field, S submit, R one round, P start or pause), never a single key, and can be turned off in Settings (WCAG 2.1.4). Targets carry `aria-keyshortcuts`; the desk's "Keyboard shortcuts" disclosure and Settings list them with the keys of focused controls (arrows on fields, charts and sliders, Escape on tips).
- **Reading order and charts.** On a phone the reading order equals the visual order; on a wide screen it reads the left column, then the right. Every chart has a text summary, a slider whose value text reads one moment or fill, and a table; the drawings are `aria-hidden` so nothing is read twice. No action needs dragging: chart pointing is optional and the sliders work with keys. Tests: `e2e/screen-reader.spec.ts`, `src/features/settings/settings.test.tsx`, `src/test/motion-engine.test.ts`.
