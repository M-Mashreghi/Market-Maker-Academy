# TASK-12.4 — Portable pack sharing and import

| Field | Value |
|---|---|
| **ID** | `TASK-12.4` |
| **Phase** | 12 — Community creators and scenario packs (optional) |
| **Status** | `[ ]` Pending; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `post-v1-rfc` |
| **Dependencies** | [TASK-12.2](./TASK-12.2.md), [TASK-12.3](./TASK-12.3.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Exchange lesson and scenario packs without accounts.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [ ] **12.4.1** — Define manifest hashing and version constraints.
- [ ] **12.4.2** — Implement local file import/export.
- [ ] **12.4.3** — Show origin, creator and license metadata.
- [ ] **12.4.4** — Support schema migration warnings.
- [ ] **12.4.5** — Never auto-execute contributed scripts.
- [ ] **12.4.6** — Test size and malicious markup inputs.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [ ] A valid pack can be imported and removed locally.
- [ ] Untrusted pack cannot mutate simulation contracts.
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
