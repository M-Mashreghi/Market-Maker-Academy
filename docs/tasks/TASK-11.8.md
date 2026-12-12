# TASK-11.8 — Advanced research lab release audit

| Field | Value |
|---|---|
| **ID** | `TASK-11.8` |
| **Phase** | 11 — Advanced simulation research lab (optional) |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `post-v1-rfc` |
| **Dependencies** | [TASK-11.4](./TASK-11.4.md), [TASK-11.5](./TASK-11.5.md), [TASK-11.6](./TASK-11.6.md), [TASK-11.7](./TASK-11.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Gate optional research features behind robust correctness.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **11.8.1** — Run independent golden result audits.
- [ ] **11.8.2** — Profile long sweeps on low-end device.
- [ ] **11.8.3** — Verify safe DSL adversarial examples.
- [ ] **11.8.4** — Check multi-asset financial conservation.
- [ ] **11.8.5** — Review privacy, open-source license and docs.
- [ ] **11.8.6** — Record RFC approval and deployment risk.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] All optional research tasks individually signed off.
- [ ] No v1 guarantee silently overwritten.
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
