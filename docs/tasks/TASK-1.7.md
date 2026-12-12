# TASK-1.7 — Risk rules and position constraints

| Field | Value |
|---|---|
| **ID** | `TASK-1.7` |
| **Phase** | 1 — Deterministic market simulation core |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-1.4](./TASK-1.4.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/core/ and src/__tests__/` |

## 1. User value and intent

Prevent illegal positions and explain rejections.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **1.7.1** — Implement configurable max absolute inventory.
- [x] **1.7.2** — Validate player bid/ask, size, tick and available cash for no-leverage mode.
- [x] **1.7.3** — Check potential worst-case fill exposure under simultaneous quotes.
- [x] **1.7.4** — Return typed actionable rejection reasons.
- [x] **1.7.5** — Specify cancellation and liquidation at session end.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Boundary tests for exact limits pass.
- [x] Rejected actions never mutate state.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Boundary tests for exact limits pass.
- **Verification 2:** Rejected actions never mutate state.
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
| Implementation summary | Pure pre-trade risk layer: scenario-driven policy (max absolute inventory, no shorts by default, no leverage), reservations derived from resting orders (bid notional at limit + worst-case fee; ask size), order checks in a fixed order (position limit, then cash or inventory) with `POSITION_LIMIT` / `INSUFFICIENT_CASH` / `INSUFFICIENT_INVENTORY`, worst-case market-buy cost by walking other actors' asks with per-fill fees, two-sided quote checks assuming simultaneous fills with `CROSSED_QUOTE`, portfolio reservation view, and an end-of-session cancel-all with valuation at the final public mark (no invented liquidation trades). |
| Files created/modified | src/core/risk/{risk,index}.ts; src/core/risk/risk.test.ts; docs/ENGINE_FORMAL_SPEC.md (implemented risk rules and session-end policy) |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 15 files / 246 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 7 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0) |
| Test outputs / exit codes | All exit 0. |
| Edge cases covered | Exact-boundary pairs: cash equal to cost passes, one minor unit less fails (with and without fees); position exactly at the limit passes, one over fails (with and without resting buys); inventory exactly covered passes, one more fails (with resting sells); short limit exactly at -25 passes, -26 fails; market-buy worst case with per-fill fee rounding (521) and limited liquidity; check order deterministic (position before cash); crossed and locked quotes; bid not allowed to fund the ask; wrong-side quote legs; rejected checks leave account and book byte-identical; session end cancels only that actor's orders and releases all reservations. |
| Documentation updated | docs/ENGINE_FORMAL_SPEC.md, docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | Wiring these checks into the run (reject before mutation, emit `order_rejected`) is the orchestrator (TASK-1.8); ledger-vs-reservation reconciliation over a run is TASK-1.10. No margin model for shorts in v1. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Reserve worst-case cash and inventory for simultaneously active quotes; release on cancel/partial fill.
- [ ] Reject invalid trading actions before state mutation.

These items are mandatory acceptance obligations, not optional suggestions.
