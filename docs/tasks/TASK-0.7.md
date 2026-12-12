# TASK-0.7 — Blueprint schemas, example contracts and validation

| Field | Value |
|---|---|
| **ID** | `TASK-0.7` |
| **Phase** | 0 — Project governance and architecture |
| **Status** | `[x]` Verified; authoritative source [TASKS.md](../TASKS.md) |
| **Release** | `v1` |
| **Dependencies** | [TASK-0.3](./TASK-0.3.md), [TASK-0.4](./TASK-0.4.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Make schema and reference fixtures usable by any implementation.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **0.7.1** — Document schema v1 and version compatibility.
- [x] **0.7.2** — Implement the standard-library fixture validator.
- [x] **0.7.3** — Validate all sample scenarios, lessons and questions.
- [x] **0.7.4** — Recompute accounting and FIFO fixtures independently.
- [x] **0.7.5** — Check link paths, task DAG and English-only policy.
- [x] **0.7.6** — Make a negative validation fixture and prove it fails.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] All sample JSON contracts validate.
- [x] Tampered sample fixture fails with an actionable message.
- [x] All listed subtasks verified; no design or test shortcuts.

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
| Files changed | scripts/contract_validator.py (new); scripts/verify_examples.py (rewritten as thin CLI); scripts/tests/test_contract_validator.py, scripts/tests/test_check_plan.py (new); examples/fixtures/accounting-fees-short.json, examples/fixtures/fifo-limit-buy.json (new, hand-computed); examples/invalid/*.json + expected-errors.json (9 negative fixtures); docs/DATA_CONTRACTS.md (schema v1 and version compatibility); examples/README.md; package.json (`check:plan` also runs the Python unit tests); .gitignore (`__pycache__`) |
| Commands and exit codes | `python scripts/verify_examples.py` (exit 0: 4 contracts, references, 4 golden fixtures, 9 negative fixtures); `python scripts/verify_examples.py examples/invalid/scenario-S01-fractional-ticks.json examples/invalid/question-Q001-unknown-answer.json examples/invalid/fifo-queue-jumping.json` (exit 1, intended, actionable messages); `python -m unittest discover -s scripts/tests` (exit 0, 27 tests); `python scripts/check_plan.py` (exit 0); `python scripts/check_governance.py` (exit 0); `npm run typecheck`, `npm run lint`, `npm run test` (85 tests), `npm run build`, `npm run test:e2e` (7 tests): all exit 0 |
| Scenario/fixture or E2E evidence | All sample scenario, lesson, question and run-manifest files validate, including cross-file references. Accounting (2 cases) and FIFO (2 cases, market sell and limit buy) recomputed from inputs. Tampered files fail: inventory over limit, fractional ticks, unknown answer id, future schema version, action sequence gap, unexpected `html` property, tampered P&L, FIFO queue jumping, duplicate JSON key. Plan-checker negatives: broken link, dependency cycle, Arabic-script text and non-ASCII filename each exit 1. |
| Security/accessibility notes | Imports are bounded data: 256 KiB, depth 32, no duplicate keys, no NaN/Infinity, safe integers only, anchored patterns matched with `\Z` (no trailing-newline bypass), validator fails closed on unknown schema keywords. No code execution. |
| Changes to contracts or ADRs | Schema files unchanged. DATA_CONTRACTS.md now defines the v1 version-compatibility, bounded-data and semantic rules. |
| Remaining blockers | None. `npm run check:plan` calls `python3`, which on this Windows machine is the Microsoft Store stub; run the `python ...` commands directly there. The TypeScript runtime import validator is later work (TASK-6.7 / content tasks). |
| Review / completion date | 2026-12-12 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
