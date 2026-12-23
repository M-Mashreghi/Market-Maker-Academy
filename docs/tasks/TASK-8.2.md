# TASK-8.2 — Responsive and accessibility audit

| Field | Value |
|---|---|
| **ID** | `TASK-8.2` |
| **Phase** | 8 — Accessibility, localization, offline and security |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-2.7](./TASK-2.7.md), [TASK-5.3](./TASK-5.3.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Ensure beginners and mobile users can play.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **8.2.1** — Audit WCAG 2.2 AA targets for main user paths.
- [x] **8.2.2** — Implement mobile game layout and accessible order form.
- [x] **8.2.3** — Verify contrast, labels, input errors and focus order.
- [x] **8.2.4** — Provide non-color indicators for gains and losses.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Automated accessibility checks on all core routes.
- [x] Manual keyboard path from entry to results succeeds.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Automated accessibility checks on all core routes.
- **Verification 2:** Manual keyboard path from entry to results succeeds.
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
| Files changed | e2e/accessibility.spec.ts, e2e/keyboard-path.spec.ts (new); src/features/desk/DeskSummary.tsx and DeskSummary.test.tsx (new); src/features/play/RunScreen.tsx; src/styles/global.css; e2e/english-layout.spec.ts (now really opens the debrief); docs/ACCESSIBILITY.md (audit record); package.json and package-lock.json (dev dependency `@axe-core/playwright` 4.14.1, MPL-2.0, free). One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1393 tests), `npm run build`, `npm run test:e2e` (83 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. The first gate failed the existing 320 px, 200% text test: my summary strip was sticky and covered the Submit button. I made it non-sticky (a sticky strip would hide the focused control, WCAG 2.4.11) and recorded why. Earlier, my debrief checks clicked a replay link on the wrong screen; they now open the debrief first. |
| Scenario/fixture or E2E evidence | 8.2.1: axe-core with WCAG 2.0, 2.1 and 2.2 A and AA rules finds zero violations on 12 core routes plus the end-of-run screen, debrief and replay, each in light and dark schemes, and on the run, lesson, quiz and daily pages at 360 px with touch (36 page checks). 8.2.2: below 64rem the desk starts with a summary (position, profit or loss, risk warning count) and Desk sections buttons that move focus to six panels; a unit test confirms focus lands on each heading, and a phone browser test confirms it and passes axe in both schemes. 8.2.3: a keyboard-only browser test goes from home to a seeded run, fills bid, ask and size in reading order, sees an invalid size marked `aria-invalid`, submits, ends, opens the debrief and the replay, with a visible focus outline at every target; contrast and labels are covered by axe. 8.2.4: signed amounts always carry + or -, the summary adds gain, loss or even in words, and its colored text passes contrast in both schemes. Acceptance: automated checks on all core routes; keyboard path from entry to results succeeds (automated; a human screen-reader pass is still recommended, see blockers). |
| Security/accessibility notes | This task is the accessibility audit; see evidence. |
| Changes to contracts or ADRs | Audit record in docs/ACCESSIBILITY.md. |
| Remaining blockers | None for the task. A manual screen-reader pass (NVDA, VoiceOver) by a person has not been done; it is noted for the release gate. |
| Review / completion date | 2026-12-23 |
