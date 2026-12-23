# TASK-8.3 — Reduced motion, screen reader and keyboard controls

| Field | Value |
|---|---|
| **ID** | `TASK-8.3` |
| **Phase** | 8 — Accessibility, localization, offline and security |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-8.2](./TASK-8.2.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Prevent the visual market from excluding users.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **8.3.1** — Implement reduced-motion mode and pause live visuals.
- [x] **8.3.2** — Add semantic live regions for major updates without flooding.
- [x] **8.3.3** — Document shortcut keys and ensure discoverability.
- [x] **8.3.4** — Test screen-reader reading order and charts' text summaries.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] No essential interaction relies on drag only.
- [x] Reduced-motion mode does not change engine decisions.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** No essential interaction relies on drag only.
- **Verification 2:** Reduced-motion mode does not change engine decisions.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

| Item | Actual execution evidence |
|---|---|
| Files changed | src/features/settings/preferences.ts, shortcuts.ts, SettingsScreen.tsx, ShortcutList.tsx, DeskShortcuts.tsx, settings.test.tsx (new); src/features/account/RiskAnnouncer.tsx (new); src/test/motion-engine.test.ts, e2e/screen-reader.spec.ts (new); src/app/App.tsx (applies the motion attribute), src/app/screens.tsx (Settings screen) and screens.test.tsx; src/features/play/RunScreen.tsx; src/styles/global.css; docs/ACCESSIBILITY.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1400 tests), `npm run build`, `npm run test:e2e` (87 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. One browser assertion used a pattern that needed ten non-space characters in a row; I corrected the pattern. The route test listed screens expected to show a status message; Settings now shows real controls, so it joined the exceptions. |
| Scenario/fixture or E2E evidence | 8.3.1: Settings → Motion offers follow-system or always reduce; the choice is saved under `preferences`, set as `<html data-motion="reduce">` and survives a reload (browser test); the stylesheet turns off animation, transition and smooth scroll for both the media query and the attribute (test); nothing moves on its own (the clock and replay start only on a press). 8.3.2: risk warnings are announced once when they appear and once when cleared, not again on a new price (test); round reports keep their existing quiet-while-running rule. 8.3.3: four Alt+Shift desk shortcuts (no single keys), `aria-keyshortcuts` on their targets, a Keyboard shortcuts disclosure on the desk and the same list in Settings; turning them off stops the keys and removes the labels (unit and browser tests). 8.3.4: heading order equals visual order on a phone and reads column by column on desktop; the price history and debrief charts have text summaries, keyboard sliders with value text, tables, and every drawing is `aria-hidden` (browser test). Acceptance: no essential drag-only interaction (charts and sliders work with keys); `src/core` never reads preferences, media queries or the page (scan test), so reduced motion cannot change engine decisions. |
| Security/accessibility notes | This task is accessibility work; see evidence. |
| Changes to contracts or ADRs | Preferences record `{ schemaVersion: 1, motion, shortcuts }` under key `preferences` and shortcut policy in docs/ACCESSIBILITY.md. |
| Remaining blockers | None. A person's screen-reader pass is still recommended before release. |
| Review / completion date | 2026-12-23 |
