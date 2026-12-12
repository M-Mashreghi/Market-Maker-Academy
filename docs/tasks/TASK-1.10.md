# TASK-1.10 — Order reservation and ledger reconciliation

| Field | Value |
|---|---|
| **ID** | `TASK-1.10` |
| **Phase** | 1 — Deterministic simulation engine |
| **Status** | `[x]` Verified; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-1.7](./TASK-1.7.md), [TASK-1.9](./TASK-1.9.md), [TASK-0.7](./TASK-0.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Prove simultaneous two-sided quotes obey pre-trade exposure budgets.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **1.10.1** — Define worst-case reserved cash and inventory per active order.
- [x] **1.10.2** — Prevent double reservation across amend/cancel/partial fill.
- [x] **1.10.3** — Specify fee reservations and the maker/taker fee path.
- [x] **1.10.4** — Add risk rejection reason codes and UI-safe messages.
- [x] **1.10.5** — Add accounting invariants for reserve/release transitions.
- [x] **1.10.6** — Generate adversarial randomized order traces.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] No negative free cash or inventory under default risk model.
- [x] All portfolio changes reconcile to fills and fees.
- [x] All listed subtasks verified; no design or test shortcuts.

## 6. Test strategy
- Relevant unit / integration / Playwright test commands and exact observed exit codes.
- `python scripts/check_plan.py` and `python scripts/verify_examples.py`.
- Add at least one negative/edge test; no fabricated evidence.

## 7. Anti-goals and risks
- No arbitrary code execution, unverified global ranking, real-money routing or mandatory remote service.
- Do not treat a document or mockup as a working product.

## 8. Completion checkpoint and verification log

| Item | Actual execution evidence |
|---|---|
| Files changed | src/core/risk/risk.ts (`orderReservations`; `exposureOf` is now its sum); src/core/risk/reservations.test.ts; src/core/sim/explain.ts (`RISK_REJECTION_CODES`, `exposureSummary`, `explainRejection`) and explain.test.ts; src/core/sim/invariants.ts (`OPEN_ORDERS_MISMATCH`, `RESERVATION_COVERAGE`) and invariants.test.ts; src/core/sim/run.ts (agent policy in the probe snapshot; each step projects only its new events); src/core/sim/{reservations,fees,adversarial}.test.ts; src/core/sim/run.test.ts; src/test/engineKit.ts; vite.config.ts (60 s test timeout); docs/ENGINE_FORMAL_SPEC.md; docs/ENGINE_ASSUMPTIONS.md. Commits: 1e28ad5 (1.10.1), ceb6024 (1.10.2), 00d514f (fix), 3292f7b (1.10.3), afc45f3 (1.10.4), 681a734 (1.10.5), 424afbc (1.10.6), then this log. |
| Commands and exit codes | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 27 files / 476 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 8 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0). Failure on the way: commit ceb6024 (1.10.2) was pushed while `npm run test` exited 1, because a chained command ran the commit after the failing test run; the failure was a load timeout in the cadence test. 00d514f fixed it (per-step projection of only new events, a 60 s suite timeout, a new projection-consistency test), and every later commit was gated on typecheck, lint and test exit codes. |
| Scenario/fixture or E2E evidence | Per-order reservations sum to exposure, with fees, partial fills and cancels. In live runs: a replacement fits only after its cancel; 20 cancel/replace cycles keep one reservation; partial fills of resting bids and asks leave free cash and free inventory unchanged. Exact cash boundaries for marketable limit and market buys with fees; maker/taker fee path; unused fee reservation released after maker fills. Risk rejections carry catalog messages plus explanations built from the player view only. Tamper tests raise `OPEN_ORDERS_MISMATCH` and `RESERVATION_COVERAGE`. 36 adversarial traces (more than 50 cash, inventory, position-limit and other rejections, and more than 500 accepted orders in total) never let free cash or free inventory go negative, and the strict probe stays clean after every step. Golden replay digests are unchanged. |
| Security/accessibility notes | Explanations use only `PublicRunView` and public scenario limits, so they cannot reveal hidden data or other actors. No new input surface. |
| Changes to contracts or ADRs | Additive only: `InvariantSnapshot.agentPolicy`, `RunInvariantInput.agentPolicy` (optional), new invariant codes, new exports (`orderReservations`, `explainRejection`, `exposureSummary`, `RISK_REJECTION_CODES`). No schema or rejection-code changes. |
| Remaining blockers | None for this task. There is still no single atomic two-sided quote command: a quote is two limit orders checked one after the other against the same exposure, which is equivalent for the budget. An atomic command needs a run-manifest schema v2 (new action kind) and is left for the play UI work. The engine's default per-step probe checks book structure only; the full invariant set runs in tests and via `strictInvariantProbe`. |
| Review / completion date | 2026-12-12 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
