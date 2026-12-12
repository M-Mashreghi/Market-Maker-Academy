# TASK-11.4 — Strategy experiment runner and parameter sweeps

| Field | Value |
|---|---|
| **ID** | `TASK-11.4` |
| **Phase** | 11 — Advanced simulation research lab (optional) |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `post-v1-rfc` |
| **Dependencies** | [TASK-11.2](./TASK-11.2.md), [TASK-11.3](./TASK-11.3.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Compare strategies across controlled synthetic conditions.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **11.4.1** — Define experiment manifest and common exogenous seeds.
- [ ] **11.4.2** — Implement bounded parameter sweep scheduler.
- [ ] **11.4.3** — Separate endogenous fills from exogenous tape.
- [ ] **11.4.4** — Create risk-adjusted comparison charts.
- [ ] **11.4.5** — Export reproducibility manifest and report.
- [ ] **11.4.6** — Test cancellation and performance ceilings.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] Reports disclose causal and fairness limitations.
- [ ] Experiment budget caps prevent browser lockups.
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
