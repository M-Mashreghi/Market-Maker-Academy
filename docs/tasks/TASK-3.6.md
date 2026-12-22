# TASK-3.6 — Offline progress and mastery tracking

| Field | Value |
|---|---|
| **ID** | `TASK-3.6` |
| **Phase** | 3 — Interactive eight-level academy |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-3.1](./TASK-3.1.md), [TASK-3.2](./TASK-3.2.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Remember learning without accounts or cloud data.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **3.6.1** — Implement versioned IndexedDB progress with graceful fallback.
- [x] **3.6.2** — Track completed lessons, attempts and skill tags.
- [x] **3.6.3** — Add reset/export controls and clear privacy notice.
- [x] **3.6.4** — Create recommendation of next eligible lesson.
- [x] **3.6.5** — Preserve progress across reload and migrations.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Progress survives browser refresh and version upgrade.
- [x] Reset deletes locally stored learning records.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Progress survives browser refresh and version upgrade.
- **Verification 2:** Reset deletes locally stored learning records.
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
| Files changed | src/storage/backend.ts (IndexedDB or memory); src/content/progress.ts (saved record v1, validation, store with merge on load, reset, export snapshot) and its tests; src/content/learning.ts (next lesson, skill summaries); src/features/academy/{CheckQuestion.tsx, LessonPage.tsx, AcademyIndex.tsx, screens.tsx}; src/features/progress/ProgressScreen.tsx and its tests; src/app/screens.tsx; src/styles/global.css; docs/DATA_CONTRACTS.md; e2e/academy.spec.ts. One commit on `main` with all five subtasks, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (777 tests), `npm run build`, `npm run test:e2e` (30 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (35 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way, two tests and one browser test failed because the new next-lesson link repeats a lesson title; they now look in the lesson list. |
| Scenario/fixture or E2E evidence | Unit tests: a second store on the same storage sees the first one's saved progress (reload); progress made while the saved record loads is merged; a damaged record, a record with schemaVersion 2 and an out-of-range record are left untouched and reset deletes them; missing, refused or failing storage falls back to memory with a notice; a lesson whose section count changes keeps its completed mark (the version-upgrade case); the validator rejects ten malformed or oversized records. Browser test in Chromium with real IndexedDB: answer a check question and read part of L04, reload, the My progress screen shows the saved skill count, reset asks for confirmation, and after another reload 0 of 24 lessons are read. |
| Security/accessibility notes | Check questions are fieldsets with a legend and labelled radio buttons; the result is in a status region. Reset is a two-step action in an alert dialog region with a Cancel button and a status message afterwards. The skills table has row and column headers. The storage notice says in plain words where progress is kept and that nothing is sent. |
| Changes to contracts or ADRs | New saved record `progress` v1 documented in DATA_CONTRACTS.md. No ADR: storage is browser-local IndexedDB, already allowed by ARCHITECTURE.md; no backend, telemetry or network. |
| Remaining blockers | None. Export writes a file; importing a progress file is not offered (run import is TASK-6.6). Records carry no timestamps by design. |
| Review / completion date | 2026-12-22 |
