# TASK-7.3 — Personal bests and local achievements

| Field | Value |
|---|---|
| **ID** | `TASK-7.3` |
| **Phase** | 7 — Daily challenges and community-friendly sharing |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-7.1](./TASK-7.1.md), [TASK-3.6](./TASK-3.6.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Give player progress without misleading global rankings.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **7.3.1** — Save personal best by scenario and engine version.
- [x] **7.3.2** — Define achievement conditions from verified local run data.
- [x] **7.3.3** — Show streaks with UTC date policy and reset rules.
- [x] **7.3.4** — Label achievements local-only rather than server-verified.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Achievements cannot fire from an incomplete run.
- [x] Reset clears streak and personal best.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Achievements cannot fire from an incomplete run.
- **Verification 2:** Reset clears streak and personal best.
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
| Files changed | src/features/history/achievements.ts, HistoryPanel.tsx (new) with achievements.test.ts and HistoryPanel.test.tsx; src/features/progress/ProgressScreen.tsx; docs/SCORING.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1355 tests), `npm run build`, `npm run test:e2e` (41 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. One expectation of mine left out the separate row for an older scenario version; the code was right (different versions are different markets), so I fixed the expectation. |
| Scenario/fixture or E2E evidence | 7.3.1: one best per scenario id, scenario version and engine version; another engine version or scenario version is a separate row; the earliest run keeps a tie. 7.3.2: each of the 8 achievements fires on its first qualifying complete run and not just below its threshold (loss of 1 cent, 4 units away, 4 scenarios); a real full session summary (120,000 ms) is complete, while one ended 1 ms early, of an unknown mode or with a mismatched scenario id is not. 7.3.3: the streak counts back from today, keeps yesterday while today is open, resets after a missed day, ignores non-daily runs; three consecutive days count in any play order. 7.3.4: the panel says the data is local and not verified by any server, not a ranking. Acceptance: incomplete runs (ended early) never set a best, earn an achievement or extend a streak (test); deleting the run history clears bests, achievements and the streak, also after reopening the store (unit test and panel test with confirmation). |
| Security/accessibility notes | The bests table has a caption and row headers in a focusable scroll region; achievements are a list with plain-text earned or not-yet status (no color or icon alone); each debrief link names its achievement; the reset uses a labelled confirmation dialog and announces the result. |
| Changes to contracts or ADRs | Rules documented in docs/SCORING.md "Personal bests, achievements and streaks". |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
