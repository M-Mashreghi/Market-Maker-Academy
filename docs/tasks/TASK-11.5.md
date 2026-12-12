# TASK-11.5 — Two-asset hedging educational prototype

| Field | Value |
|---|---|
| **ID** | `TASK-11.5` |
| **Phase** | 11 — Advanced simulation research lab (optional) |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `post-v1-rfc` |
| **Dependencies** | [TASK-11.4](./TASK-11.4.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Explore basic cross-asset inventory exposure without real trading.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **11.5.1** — Write RFC for independent versus correlated processes.
- [ ] **11.5.2** — Specify integer accounting in two instruments.
- [ ] **11.5.3** — Define capital and inventory reservations.
- [ ] **11.5.4** — Create a synthetic hedge scenario.
- [ ] **11.5.5** — Add portfolio equity and risk property tests.
- [ ] **11.5.6** — Document model realism limits.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] Portfolio total equals sum of cash and holdings valuations.
- [ ] No accidental cross-asset book liquidity.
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
