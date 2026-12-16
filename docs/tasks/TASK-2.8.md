# TASK-2.8 — Guided play hints and accessible event debrief

| Field | Value |
|---|---|
| **ID** | `TASK-2.8` |
| **Phase** | 2 — Playable browser game |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Release** | `v1` |
| **Dependencies** | [TASK-2.7](./TASK-2.7.md), [TASK-1.10](./TASK-1.10.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Make the first session understandable to a non-finance user.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **2.8.1** — Build optional guided overlay without blocking free play.
- [x] **2.8.2** — Explain first quote, first fill and first rejection.
- [x] **2.8.3** — Connect descriptions to actual event IDs.
- [x] **2.8.4** — Show inventory reservation and fee impact clearly.
- [x] **2.8.5** — Add skip/help toggles and keyboard operation.
- [x] **2.8.6** — Test flow with no-fills and low-vision scenarios.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] First-time guest understands quote/fill/result sequence.
- [x] Explanations do not infer private state.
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
| Files changed | src/features/coach/{tips.ts, moments.ts, Coach.tsx} and tests; src/features/account/TradeLog.tsx (jump to an event); src/features/play/RunScreen.tsx; src/styles/global.css; e2e/guided-play.spec.ts. One commit on `main` with all six subtasks, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (668 tests), `npm run build`, `npm run test:e2e` (25 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (30 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way, the low-vision test failed with 257 px of overflow; inputs, grids and the depth table now shrink or scroll inside their panel. |
| Scenario/fixture or E2E evidence | The reserved cash in the first-order text equals the engine portfolio's reservation, with and without fees. The fill and rejection texts are checked against the event number they cite. Browser tests: a keyboard-only start through the first fill, a full session without orders that ends in an explained debrief, and 320 px width with text at 200% plus forced colors without sideways scroll on the desk or the debrief. |
| Security/accessibility notes | Explanations were checked on 30 seeded runs across the three modes for words about hidden traders or values. The guide is optional, sits in the page, keeps focus when hidden and reports its state with `aria-expanded`. |
| Changes to contracts or ADRs | None. |
| Remaining blockers | None. The first acceptance item (a first-time guest understands the sequence) is covered by automated flow tests only; no real beginner has tried it yet. Hiding the tips is remembered until the page is reloaded. |
| Review / completion date | 2026-12-16 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
