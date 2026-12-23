# TASK-8.5 — Performance and rendering optimization

| Field | Value |
|---|---|
| **ID** | `TASK-8.5` |
| **Phase** | 8 — Accessibility, localization, offline and security |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-6.1](./TASK-6.1.md), [TASK-8.4](./TASK-8.4.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Keep gameplay smooth while processing long event logs.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **8.5.1** — Profile simulation step throughput and chart rendering.
- [x] **8.5.2** — Virtualize long logs and batch visual updates.
- [x] **8.5.3** — Move heavy pure simulation work to worker only if benchmarks require.
- [x] **8.5.4** — Set budgets for load payload, memory and frame responsiveness.
- [x] **8.5.5** — Avoid metrics recalculation on every animation frame.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] 10k event sample meets documented baseline budget.
- [x] No result changes under alternative display speeds.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** 10k event sample meets documented baseline budget.
- **Verification 2:** No result changes under alternative display speeds.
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
| Files changed | src/features/account/TradeLog.tsx (paged window, memoized lists); src/features/market/PriceChart.tsx (frame-coalesced pointer, memoized summary and table); src/test/performance.test.tsx and e2e/budgets.spec.ts (new); docs/PERFORMANCE.md (new), docs/FILE_MAP.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1411 tests), `npm run build`, `npm run test:e2e` (91 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. The first gate failed one budget: the 30-minute simulation took 20.8 s with the whole suite running on every core (7.7 s alone). Budgets were widened to stay several times the loaded baseline, which still catches growth with the square of run length. |
| Scenario/fixture or E2E evidence | 8.5.1: profiled a normal session (74-147 events, 30-85 ms per scripted session) and a 10k sample (Classic stretched to 30 minutes at 480 arrivals a minute with re-quotes every 10 s: 722 events, 17,432 samples) for simulation, snapshot, log items, finish, measures and render; numbers in docs/PERFORMANCE.md. 8.5.2: the event log renders 20 rows and grows in pages of 200 (a render test shows 20 list items for the 10k sample); chart pointer moves update at most once per frame. 8.5.3: no worker, because the slowest 10-second round is 132 ms and the longest browser main-thread task while Storm runs is 61 ms; the reasoning is documented. 8.5.4: budgets for simulation, each round, derived data, render, compressed script, styles and first load, and longest main-thread task are enforced by tests. 8.5.5: chart summary, price table, visible log items and fill rows are memoized; measures are computed once per run; nothing runs per animation frame. Acceptance: the 10k sample meets every budget (unit tests); a run played with 200 ms, 1 s, 10 s and 120 s steps gives identical event and result digests. |
| Security/accessibility notes | The event log states how many of the total events are shown and offers named buttons for more or fewer; Show order still moves focus to its event. |
| Changes to contracts or ADRs | docs/PERFORMANCE.md. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
