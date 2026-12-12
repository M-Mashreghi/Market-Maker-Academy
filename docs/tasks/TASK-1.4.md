# TASK-1.4 — Portfolio and cash ledger

| Field | Value |
|---|---|
| **ID** | `TASK-1.4` |
| **Phase** | 1 — Deterministic market simulation core |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-1.1](./TASK-1.1.md), [TASK-1.3](./TASK-1.3.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/core/ and src/__tests__/` |

## 1. User value and intent

Reconcile order fills, cash, inventory, fees and P&L.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **1.4.1** — Apply signed inventory and cash movements on fills.
- [x] **1.4.2** — Record explicit fees including fee beneficiary or sink.
- [x] **1.4.3** — Compute equity at mark using fixed-point arithmetic.
- [x] **1.4.4** — Capture initial equity and classify realized/unrealized fields carefully.
- [x] **1.4.5** — Prevent phantom cash and double counted fills.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Cash/inventory reconciliation from fills passes.
- [x] Mark-to-market P&L equals equity minus initial equity.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Cash/inventory reconciliation from fills passes.
- **Verification 2:** Mark-to-market P&L equals equity minus initial equity.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

**Verified on 2026-12-12 by execution agent.**

| Field | Execution agent entry |
|---|---|
| Implementation summary | Immutable ledger: accounts opened with initial cash, position and opening mark (initial equity captured); `applyFill` moves signed inventory and cash between maker and taker and fees to a venue fee sink, atomically, with checked arithmetic; ceiling-toward-payer basis-point fees computed without intermediate overflow; `fillFromExecution` builds fills from book executions; mark-to-market valuation with exact FIFO-lot realized/unrealized split; journal plus `reconcile` that recomputes balances from initial state and checks cash, inventory, fee and lot conservation; duplicate fills rejected. |
| Files created/modified | src/core/portfolio/{ledger,index}.ts; src/core/portfolio/ledger.test.ts; src/core/types/errors.ts (`DUPLICATE_FILL`, `UNKNOWN_ACCOUNT`); docs/DECISIONS/ADR-0008.md (addendum); docs/ENGINE_FORMAL_SPEC.md (implemented ledger) |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 13 files / 200 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 7 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0) |
| Test outputs / exit codes | All exit 0. One first-run failure was a wrong test expectation (zero-sum check ignored revaluation of the initial aggregate inventory to the new mark); the test now asserts the exact revaluation amount and exact zero-sum at the opening mark. |
| Edge cases covered | Both accounting golden fixtures (A001 fee-free, A002 fees + tick value 10 + short) through the real ledger; A001 split +100 realized / -100 unrealized; fee table including exact boundaries and the 1e14 x 100% maximum; fee never undercharges over a sweep; fee sink and both payers' fees; duplicate fill, unknown account, self-fill, negative fee and overflow all leave the ledger byte-identical; phantom cash injected outside a fill is detected by `reconcile`; long-to-short flip realizes then opens a short lot; seeded 1,500-order book + ledger trace with maker/taker fees: reconcile clean, P&L identity per actor, zero-sum at the opening mark. |
| Documentation updated | docs/ENGINE_FORMAL_SPEC.md, ADR-0008 addendum, docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | Reservations (`reservedCashMinor`, `reservedPosition`) stay 0 until risk rules (TASK-1.7) and reservation reconciliation (TASK-1.10). Cash may go negative in the ledger itself; preventing that is the risk layer's job. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Separate cash, inventory, available buying power and reserved order exposure.
- [ ] Prove the `A001` cash/mark fixture; include nonzero fee fixture and no-loan rules.

These items are mandatory acceptance obligations, not optional suggestions.
