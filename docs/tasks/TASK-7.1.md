# TASK-7.1 — Offline daily UTC challenge selection

| Field | Value |
|---|---|
| **ID** | `TASK-7.1` |
| **Phase** | 7 — Daily challenges and community-friendly sharing |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-4.7](./TASK-4.7.md), [TASK-6.3](./TASK-6.3.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Offer a recurring reason to return without server infrastructure.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **7.1.1** — Choose daily scenario from date UTC and catalog version.
- [x] **7.1.2** — Derive public deterministic seed stable for all users on same date.
- [x] **7.1.3** — Define daily challenge id and expiry semantics.
- [x] **7.1.4** — Keep daily runs available locally after date changes.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Same UTC day and version selects same challenge.
- [x] No timezone-dependent challenge mismatch.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Same UTC day and version selects same challenge.
- **Verification 2:** No timezone-dependent challenge mismatch.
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
| Files changed | src/features/daily/daily.ts, DailyScreen.tsx (new) with daily.test.ts and DailyScreen.test.tsx; src/features/history/historyStore.ts (new); src/features/runs/savedRuns.ts (`historySummaryOf`; finished runs also go to the history); src/app/screens.tsx and screens.test.tsx; e2e/daily.spec.ts (new); docs/DATA_CONTRACTS.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1339 tests), `npm run build`, `npm run test:e2e` (40 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. None. |
| Scenario/fixture or E2E evidence | 7.1.1: the scenario is chosen from the SHA-256 of the salted, versioned UTC day over a catalog that pins every scenario's version; a test fails if a shipped scenario version changes without a new catalog version; every scenario appears over 2027. 7.1.2: the seed is `d` + YYYYMMDD + six hex digits, pinned for five days from 2026 to 2099, valid as a run seed, the same on every call and every device. 7.1.3: id `daily-v1-<day>`; open from 00:00 UTC (23:59:59.999 the day before is future, 00:00 is today, 23:59:59.999 is still today, the next 00:00 is past); `dailyDayOfRun` recognises exactly that day's run id; impossible or out-of-range days are refused. 7.1.4: a finished daily run is summarised with its daily day and the device day it finished (an attempt finished at 00:30 UTC the next day keeps its daily day), the history survives a reload, damaged entries are skipped; the daily screen lists finished daily challenges with best result, attempts, Debrief and Play again. Browser test with a fixed clock: play the 2026-12-24 challenge at 23:58 UTC, then at 00:05 UTC on 2026-12-25 the page shows the new day and still lists the 2026-12-24 challenge. |
| Security/accessibility notes | Today's and past challenges are labelled regions; the past-day picker is a labelled date input limited to valid days; the history table has a caption and row headers in a focusable scroll region. |
| Changes to contracts or ADRs | Daily derivation and IndexedDB key `history` in DATA_CONTRACTS.md "Daily challenge and run history". |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Derive UTC challenge day in application boundary and pass explicit date/seed into pure core.
- [ ] No hidden event data in share links.

These items are mandatory acceptance obligations, not optional suggestions.
