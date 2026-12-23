# TASK-4.8 — Scenario golden seeds and difficulty audit

| Field | Value |
|---|---|
| **ID** | `TASK-4.8` |
| **Phase** | 4 — Market scenario design |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Release** | `v1` |
| **Dependencies** | [TASK-4.7](./TASK-4.7.md), [TASK-1.10](./TASK-1.10.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Make ten scenario packs reproducible, fair and engaging.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **4.8.1** — Pin scenario versions and at least two baseline seeds each.
- [x] **4.8.2** — Run no-action and reference-policy smoke traces.
- [x] **4.8.3** — Audit S01-S10 hidden-signal reveal boundaries.
- [x] **4.8.4** — Verify fair comparison metadata for exogenous events.
- [x] **4.8.5** — Measure unbounded event count and duration risks.
- [x] **4.8.6** — Run human-readable scenario debrief tests.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] All ten scenarios have recorded reference signatures.
- [x] Scenario JSON changes invalidate appropriate golden fixtures.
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
| Files changed | src/test/scenario-signatures.test.ts and scenario-signatures.json (new); src/features/result/debriefAll.test.tsx (new); docs/SCENARIO_ACCEPTANCE.md (reference signatures, audits, measurements). One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (993 tests), `npm run build`, `npm run test:e2e` (36 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (51 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way: my first key-order check used a JSON.stringify replacer list, which also dropped nested fields and so changed the hash; it now reverses keys recursively. An import of IDLE from the wrong module made the first run fail to load. |
| Scenario/fixture or E2E evidence | All ten scenarios have recorded reference signatures: version, SHA-256 content hash of the scenario file with sorted keys, engine version, and on two baseline seeds a no-action trace (0 fills) and a reference-policy trace (fills above 0) with event and result digests, fills, profit or loss and counts of each player-visible event type. Scenario JSON changes invalidate golden fixtures: the test fails with a bump-the-version message when a file's hash changes with the same version, and fails on any trace change; a negative test shows a one-unit change in S01 activity changes both the hash and the no-action digest, while reordering keys does not change the hash. Reveal boundaries: for all ten scenarios revealRun refuses while running, and after the end only S04 returns a reveal. Fair comparison: for every scenario the fair value path and news of a no-action run and an active run on the same seed are identical, another seed gives a different market, and the run result records scenario id, version, engine version and seed. Event counts: shipped scenarios produce 290 to 1,081 events per run with a re-quoting player (test bound: below 20,000 and 60 per simulated second); a run at the content limits produced 28,558 events in about 3 s on this machine and finished without a fault (test bound 500,000). Readable debriefs: the reference run of each scenario renders the standard panels, its objectives and its fill count, with no NaN, undefined, Infinity or null text, and shows the reveal only for S04, chapters only for S09 and S10, and the delay summary only for S08. |
| Security/accessibility notes | Tests only; no UI change in this task. |
| Changes to contracts or ADRs | None. New test-only data file src/test/scenario-signatures.json. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
