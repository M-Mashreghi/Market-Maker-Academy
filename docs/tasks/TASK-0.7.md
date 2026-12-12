# TASK-0.7 — Blueprint schemas, example contracts and validation

| Field | Value |
|---|---|
| **ID** | `TASK-0.7` |
| **Phase** | 0 — Project governance and architecture |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-0.3](./TASK-0.3.md), [TASK-0.4](./TASK-0.4.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Make schema and reference fixtures usable by any implementation.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **0.7.1** — Document schema v1 and version compatibility.
- [ ] **0.7.2** — Implement the standard-library fixture validator.
- [ ] **0.7.3** — Validate all sample scenarios, lessons and questions.
- [ ] **0.7.4** — Recompute accounting and FIFO fixtures independently.
- [ ] **0.7.5** — Check link paths, task DAG and English-only policy.
- [ ] **0.7.6** — Make a negative validation fixture and prove it fails.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] All sample JSON contracts validate.
- [ ] Tampered sample fixture fails with an actionable message.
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
