# TASK-1.1 — Exact-price market domain primitives

| Field | Value |
|---|---|
| **ID** | `TASK-1.1` |
| **Phase** | 1 — Deterministic market simulation core |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-0.3](./TASK-0.3.md), [TASK-0.4](./TASK-0.4.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/core/ and src/__tests__/` |

## 1. User value and intent

Avoid floating-point accounting and undefined market states.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **1.1.1** — Implement branded PriceTicks, Quantity and CashMinor types.
- [x] **1.1.2** — Define limit and market orders, sides and timestamps.
- [x] **1.1.3** — Add tick-size and allowed-size validation.
- [x] **1.1.4** — Create test factories and immutable order snapshots.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Reject negative quantity, off-tick price and invalid side.
- [x] Roundtrip unit conversion tests pass.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Reject negative quantity, off-tick price and invalid side.
- **Verification 2:** Roundtrip unit conversion tests pass.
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
| Implementation summary | Runtime constructors for every branded unit (`priceTicks`, `quantity`, `cashMinor`, `tickValueMinor`, `position`, `basisPoints`, `virtualTimeMs`, `eventSeq`, `orderId`, `actorId`) returning `Result<T>` with stable rejection codes; checked `add`/`sub`/`mul` and `notionalMinor` per the ADR-0007 overflow policy; exact conversions ticks <-> per-unit minor and minor <-> decimal string with integer arithmetic only. Side/kind parsing, `InstrumentRules` (price grid, lot size, min/max size), `validatePrice`/`validateQuantity`, `validateOrderRequest` with a fixed check order, frozen `acceptOrder` snapshots and copy-on-write `withOrderChanges`; deterministic `makeLimitOrder`/`makeMarketOrder` factories that go through the real validators. ADR-0008 adds five error codes. |
| Files created/modified | src/core/domain/{result,units,orders,factories,index}.ts; src/core/domain/{units,orders}.test.ts; src/core/types/errors.ts (5 codes appended); docs/DECISIONS/ADR-0008.md; docs/ARCHITECTURE.md |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0, includes core-purity rules); `npm run test` (exit 0, 9 files / 138 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 7 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 27 tests) |
| Test outputs / exit codes | All exit 0. One first-run failure fixed before completion: a fractional price below the minimum tick (0.5) returned `OFF_TICK_PRICE`; it now returns `INVALID_PRICE`. |
| Edge cases covered | Negative/zero/fractional/oversized/wrong-type quantity; off-tick (fractional and off-grid) price; invalid side and kind; NaN, Infinity, strings and null; malformed ids; ADR worst-case notional 1e6 x 1e8 x 1e4 and above-cash-bound notional rejected; MAX_SAFE_INTEGER boundaries; -0 normalization; round trips ticks <-> minor for 5 tick values and minor <-> decimal string over a signed sweep; extra fraction digits rejected not rounded; frozen snapshots throw on mutation. |
| Documentation updated | ADR-0008, docs/ARCHITECTURE.md, docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | Risk-limit and reservation checks (`INSUFFICIENT_CASH`, `POSITION_LIMIT`) are later tasks (TASK-1.7/1.10). |
| Completed date | 2026-12-12 |

After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Use scenario-level tick conversion, quantity validation and overflow-safe multiplication.
- [ ] Add invalid-price, overflow and serialization round-trip test vectors.

These items are mandatory acceptance obligations, not optional suggestions.
