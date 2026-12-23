# TASK-6.5 — Results, charts and run comparison

| Field | Value |
|---|---|
| **ID** | `TASK-6.5` |
| **Phase** | 6 — Replay, analytics and explainability |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-6.3](./TASK-6.3.md), [TASK-6.4](./TASK-6.4.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Give each completed session a useful takeaway.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **6.5.1** — Build comprehensive results panel with benchmark comparison.
- [x] **6.5.2** — Allow compare two saved runs on compatible rulesets.
- [x] **6.5.3** — Show event-linked equity and inventory charts.
- [x] **6.5.4** — Add shareable static summary with privacy-conscious defaults.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Metrics agree with exported raw run data.
- [x] Incompatible engine versions explicitly flagged.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Metrics agree with exported raw run data.
- **Verification 2:** Incompatible engine versions explicitly flagged.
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
| Files changed | src/features/result/ResultPanels.tsx (new: `BenchmarkPanel`, `ComparePanel`, `SharePanel`, `shareText`) with ResultPanels.test.tsx; src/features/analytics/AccountChart.tsx and compare.ts (new); src/features/result/finishedRuns.ts (`listFinishedRuns`, most recent first), ResultScreen.tsx (new panels), src/styles/global.css; e2e/classic-round.spec.ts; docs/REPLAY_PROTOCOL.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1310 tests), `npm run build`, `npm run test:e2e` (38 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. None. |
| Scenario/fixture or E2E evidence | 6.5.1: the debrief shows the player, no action, the fixed-spread bot and the inventory-aware bot side by side (four separate columns, never one score), the relative result or the reason it is withheld, exposure against the limit, each bot's rule and the counterfactual caveat (jsdom and browser tests). 6.5.2: two finished runs of the same scenario and engine version are compared measure by measure, with a note when the seeds differ; another engine version, scenario or scenario version is refused with both values named (`compatibility` tests and a jsdom test with engine 0.2.0 against 0.3.0); with no other run the panel says how to get one. 6.5.3: equity and position charts, one value axis each, with every fill marked; arrow keys, Home and End step from fill to fill and the spoken value names the fill number, event number, time, trade, equity and position; a table lists the same facts (jsdom and browser tests). 6.5.4: the share summary leaves out the seed and trade details until ticked, always ends with the local-unverified disclaimer, is copied (never uploaded), and explains when copying is blocked. Metrics agree with raw run data: re-simulating the run record gives identical fill rows, profit breakdown, fill ratio and refused-order count to the live run, and its profit equals the engine result. The 320 px, 200% text debrief check in the guided-play browser test still has no sideways scroll. |
| Security/accessibility notes | Tables have captions and row headers in focusable scroll regions; the charts are one focusable slider with a full spoken value and an equivalent table; the selected fill also gets a focus-colored outline; the share options are labelled checkboxes and the copy result is announced. |
| Changes to contracts or ADRs | New `compatibility(a, b)` and `listFinishedRuns()`; the share text format is documented in REPLAY_PROTOCOL.md. |
| Remaining blockers | None. Saving runs across reloads (so comparisons can include older runs) is TASK-6.6. |
| Review / completion date | 2026-12-23 |
