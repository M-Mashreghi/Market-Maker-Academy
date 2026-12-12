# TASK-1.10 — Order reservation and ledger reconciliation

| Field | Value |
|---|---|
| **ID** | `TASK-1.10` |
| **Phase** | 1 — Deterministic simulation engine |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-1.7](./TASK-1.7.md), [TASK-1.9](./TASK-1.9.md), [TASK-0.7](./TASK-0.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Prove simultaneous two-sided quotes obey pre-trade exposure budgets.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **1.10.1** — Define worst-case reserved cash and inventory per active order.
- [ ] **1.10.2** — Prevent double reservation across amend/cancel/partial fill.
- [ ] **1.10.3** — Specify fee reservations and the maker/taker fee path.
- [ ] **1.10.4** — Add risk rejection reason codes and UI-safe messages.
- [ ] **1.10.5** — Add accounting invariants for reserve/release transitions.
- [ ] **1.10.6** — Generate adversarial randomized order traces.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] No negative free cash or inventory under default risk model.
- [ ] All portfolio changes reconcile to fills and fees.
- [ ] All listed subtasks verified; no design or test shortcuts.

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
| Files changed | Not started |
| Commands and exit codes | Not run |
| Scenario/fixture or E2E evidence | Not run |
| Security/accessibility notes | Not reviewed |
| Changes to contracts or ADRs | None |
| Remaining blockers | None recorded |
| Review / completion date | Pending |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
