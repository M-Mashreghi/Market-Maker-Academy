# TASK-1.3 — Price-time priority order book

| Field | Value |
|---|---|
| **ID** | `TASK-1.3` |
| **Phase** | 1 — Deterministic market simulation core |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-1.1](./TASK-1.1.md), [TASK-1.2](./TASK-1.2.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/core/ and src/__tests__/` |

## 1. User value and intent

Support truthful executions in a minimal discrete limit order book.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **1.3.1** — Implement bid/ask books sorted by price and FIFO arrival.
- [x] **1.3.2** — Implement limit, market and cancellation behavior.
- [x] **1.3.3** — Support partial fills and market residual cancellation.
- [x] **1.3.4** — Reject crossed resting book and duplicate active IDs.
- [x] **1.3.5** — Implement trade price rule from resting order.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] FIFO and partial fill test suites pass.
- [x] No negative resting quantity or invalid execution price.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** FIFO and partial fill test suites pass.
- **Verification 2:** No negative resting quantity or invalid execution price.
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
| Implementation summary | Pure, immutable price-time priority order book: bids descending / asks ascending, FIFO within a level by arrival sequence; limit and market submission, multi-level sweeps, partial fills, limit remainder rests at its own price at the back of its level, market remainder expires; executions print at the resting order's price; owner-only cancel (including partially filled remainders); duplicate resting ids and self-trades (policy: reject incoming) rejected without mutation; aggregated public depth without ids or actors; `checkBookInvariants` (sorted, non-empty levels, 0 < remaining <= quantity, FIFO, unique ids, never crossed). |
| Files created/modified | src/core/orderbook/{book,index}.ts; src/core/orderbook/book.test.ts; docs/ENGINE_FORMAL_SPEC.md (implemented order book, self-trade policy) |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 12 files / 180 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 7 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0) |
| Test outputs / exit codes | All exit 0. |
| Edge cases covered | Both golden FIFO fixtures (`fifo-golden.json`, `fifo-limit-buy.json`) reproduced by the real book; trade at resting price when the aggressive limit is far through; three-order two-level sweep; market order against an empty book; no queue jumping after cancel; cancel by non-owner, unknown and already-canceled ids; canceled order never fills; duplicate id and self-trade leave the book byte-identical; frozen inputs never mutated; invariant checker detects crossed books and negative remaining; seeded 2,000-action random trace keeps all invariants, never fills an actor against itself, never prints outside the taker's limit and conserves quantity (submitted = resting + canceled + expired + 2 x executed). |
| Documentation updated | docs/ENGINE_FORMAL_SPEC.md, docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | Run-wide id uniqueness (filled/canceled ids) and risk reservations belong to the orchestrator and TASK-1.7/1.10. Book operations copy arrays (O(n)); acceptable now, revisit with profiling. |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Match incoming orders at resting limit price; enforce strict price-time FIFO.
- [ ] Include no-counterparty, three-level sweep, partial cancel, and duplicate-active-ID fixtures.

These items are mandatory acceptance obligations, not optional suggestions.
