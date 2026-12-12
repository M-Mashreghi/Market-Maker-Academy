# TASK-2.1 — Application shell and navigation

| Field | Value |
|---|---|
| **ID** | `TASK-2.1` |
| **Phase** | 2 — Playable browser game and market terminal |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-0.5](./TASK-0.5.md), [TASK-0.6](./TASK-0.6.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Deliver an intuitive responsive navigation spine.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **2.1.1** — Build landing and app shell with consistent navigation.
- [x] **2.1.2** — Implement hash-safe routes for play, learn, exams, scenarios and results.
- [x] **2.1.3** — Use semantic landmarks, keyboard focus and empty states.
- [x] **2.1.4** — Make demo route usable without account.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] All routes load via direct link and back navigation.
- [x] Keyboard can reach all primary navigation.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** All routes load via direct link and back navigation.
- **Verification 2:** Keyboard can reach all primary navigation.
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
| Files changed | src/app/AppShell.tsx (new: skip link, header, primary navigation with `aria-current`, main, footer); src/app/screens.tsx and screens.test.tsx (new: one screen per catalog route with its documented empty state, not-found); src/app/App.tsx and App.test.tsx (screen selection, focus to `h1` on route change, `document.title`); src/styles/global.css (wrapping navigation, link button, heading focus); e2e/navigation.spec.ts and e2e/no-account.spec.ts (new); docs/INFORMATION_ARCHITECTURE.md. Commits on `main`: 49d5646 (2.1.1), 1f309db (2.1.2), d83f7cf (2.1.3), 9992acd (2.1.4), then this log. |
| Commands and exit codes | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 531 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 15 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0). Each subtask commit ran typecheck, lint, unit and browser tests first. Failure on the way: one full-gate `npm run test:e2e` run exited 1 (7 passed, the rest timed out after 1.4 min while the machine was under heavy load; the Python suite was 3x slower in the same run). Its output was overwritten before I read it, so the failing test is not known. Four later runs, including the final gate run above, passed 15/15. |
| Scenario/fixture or E2E evidence | All 8 primary routes and 7 deep or invalid routes load by direct link and after reload with the right `h1`; back and forward restore each screen and title; Tab reaches the skip link, brand and all 8 primary links in order, Enter follows one and focus lands on the new `h1`; no route overflows 360px and the navigation stays visible (wraps). Demo path Home → Play free → Play → Academy works with localStorage, sessionStorage and indexedDB blocked, with no sign-in text, form, password field, cookie, external request or console error. |
| Security/accessibility notes | One banner, navigation, main, contentinfo and `h1` per screen (unit-tested on several routes). Route parameters and unknown paths render as text only (markup in a path does not render; tested). No storage access in the shell. |
| Changes to contracts or ADRs | None to data contracts. INFORMATION_ARCHITECTURE.md now points to the implemented shell and records the focus and title behavior. |
| Remaining blockers | None. Play, Academy, Scenarios, Exams, Daily challenge, My progress and Settings show truthful "not available yet" states; their features are later tasks (2.2 onward, Phases 3 to 7). The intermittent e2e timeout could not be reproduced; watch for it. |
| Review / completion date | 2026-12-12 |
