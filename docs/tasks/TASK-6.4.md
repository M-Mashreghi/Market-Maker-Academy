# TASK-6.4 — Rule-based educational diagnostics

| Field | Value |
|---|---|
| **ID** | `TASK-6.4` |
| **Phase** | 6 — Replay, analytics and explainability |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-6.2](./TASK-6.2.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Explain key mistakes without an expensive AI dependency.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **6.4.1** — Detect sustained inventory, excessive rejects and wide spreads.
- [x] **6.4.2** — Detect adverse post-fill markouts with sufficient data.
- [x] **6.4.3** — Attach evidence timestamps and safe explanation templates.
- [x] **6.4.4** — Offer targeted lesson link and distinguish correlation from cause.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Each diagnosis has trigger and false-positive test.
- [x] No diagnosis claims causality without evidence.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Each diagnosis has trigger and false-positive test.
- **Verification 2:** No diagnosis claims causality without evidence.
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
| Files changed | src/features/analytics/diagnostics.ts, DiagnosesPanel.tsx (new) with diagnostics.test.ts and DiagnosesPanel.test.tsx; src/features/result/ResultScreen.tsx ("Patterns in your run" after "One thing to work on"); docs/SCORING.md (rules table). One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1305 tests), `npm run build`, `npm run test:e2e` (38 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. Two of my hand calculations in the first test draft were wrong (I used the next price point instead of the last one at or before the horizon); the code was right, the test comments now show the correct working. |
| Scenario/fixture or E2E evidence | 6.4.1: long-held position (max(3, half the limit) units from the start for 30 s), many refused orders (3+ and 25%+ of orders sent) and far-away prices (5+ limit orders, half 8+ ticks from the public price, at most 0.2 fills per order) each fire on their pattern with the expected text and evidence, and stay silent just below each threshold (29.999 s, 4 units, starting inventory as reference, 10 accepted with 3 refused, 2 refused, 4 orders, 7 ticks away, 0.4 fills per order). 6.4.2: adverse markouts fire on 5 measurable fills averaging -3.6 ticks with 4 of 5 against (hand-checked in the test comment) and stay silent with 4 measurable fills, with a fill too close to the end, and with a mixed run. 6.4.3: each diagnosis lists timed evidence (shown as m:ss) and a caveat; no title or text uses causal wording (checked). 6.4.4: each links one lesson whose id and title exist in the shipped academy (all five possible links checked); the panel shows the pattern, evidence, caveat and lesson link, and says plainly when nothing was found. Real runs: doing nothing gives no diagnosis; quoting 12 ticks wide gives far-away prices; orders of 50 units give many refused orders. |
| Security/accessibility notes | Each pattern is a section labelled by its heading, evidence is a list with `<time>` values, and lesson links name the lesson. |
| Changes to contracts or ADRs | New `diagnose` and `diagnosticInputOfRun`; thresholds in `RULES` and docs/SCORING.md. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
