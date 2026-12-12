# TASK-7.6 — UTC daily challenge and local-score fairness

| Field | Value |
|---|---|
| **ID** | `TASK-7.6` |
| **Phase** | 7 — Daily challenge and shareable play |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-7.5](./TASK-7.5.md), [TASK-6.7](./TASK-6.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Prevent misleading competition claims and timezone drift.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **7.6.1** — Document daily seed derivation and versioning.
- [ ] **7.6.2** — Test dates at 00:00 UTC and local timezone boundaries.
- [ ] **7.6.3** — Validate local challenge share links across rebuilds.
- [ ] **7.6.4** — Label score exports as unverified and self-reported.
- [ ] **7.6.5** — Document clock manipulation/offline limitations.
- [ ] **7.6.6** — Offer no-login recovery and easy replay controls.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] Same UTC date and versions yield same challenge seed.
- [ ] UI never claims trusted global rank.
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
