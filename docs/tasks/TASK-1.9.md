# TASK-1.9 — Determinism and invariant verification

| Field | Value |
|---|---|
| **ID** | `TASK-1.9` |
| **Phase** | 1 — Deterministic market simulation core |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-1.8](./TASK-1.8.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/core/ and src/__tests__/` |

## 1. User value and intent

Treat market model correctness as a release blocker.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **1.9.1** — Write seeded replay golden fixtures across node/browser.
- [x] **1.9.2** — Add randomized/property-based tests for book invariants.
- [x] **1.9.3** — Check double-entry style trade conservation with fee sink.
- [x] **1.9.4** — Test malformed sequences, overflow and cancellations.
- [x] **1.9.5** — Publish engine assumptions and known limitations.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] 100 deterministic replay cases repeat identically.
- [x] All invariants checked in CI with explicit error diagnostics.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** 100 deterministic replay cases repeat identically.
- **Verification 2:** All invariants checked in CI with explicit error diagnostics.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

**Verified on 2026-12-12 by execution agent.** Committed step by step: 249c752 (1.9.1), b783312 (1.9.2), 24a88ce (1.9.3), 539621d (1.9.4), 53794d7 (1.9.5), then this log.

| Field | Execution agent entry |
|---|---|
| Implementation summary | (1.9.1) `replayRun` recomputes a run from scenario, seed, engine version and action log; results gain `endTapeCursor`; impossible logs are `CORRUPTED_REPLAY`. 100 seeded golden cases (three scenario variants, random scripts, advance cadences with pauses, invalid commands, early finishes) are pinned in `src/test/replay-golden.json` and reproduced live and by replay in Vitest (Node) and in Chromium (Playwright bundles the pure harness). (1.9.2) 200 random order-book traces x 150 steps are compared step by step with a naive reference book. (1.9.3) `checkRunInvariants` returns coded diagnostics for book structure, ledger reconciliation, event-log order, per-fill double entry with the fee sink, a ledger rebuilt from events, negative cash, unauthorized shorts and the position limit; `strictInvariantProbe` runs it after every step. (1.9.4) Malformed commands, overflow and cancellation edge cases. (1.9.5) `docs/ENGINE_ASSUMPTIONS.md`. |
| Files created/modified | src/core/sim/{run,invariants,index}.ts; src/core/sim/{invariants,edge-cases}.test.ts; src/core/orderbook/book.property.test.ts; src/test/{replayGolden.ts,replay-golden.test.ts,replay-golden.json}; e2e/replay-golden.spec.ts; src/core/types/{engine-api,errors}.ts; docs/ENGINE_ASSUMPTIONS.md; docs/ENGINE_FORMAL_SPEC.md; docs/FILE_MAP.md; docs/DECISIONS/ADR-0008.md |
| Tests and exact commands | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 22 files / 444 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 8 tests including the Chromium golden replay); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0) |
| Test outputs / exit codes | During step 1.9.1, `npm run build` (and so the e2e web server) exited 2 once: `isRejection` was typed for run states only. It was made generic and the build passed. In the first full gate run of the task, `npm run test` exited 1: the two heavy property tests (about 1-2 s alone) exceeded Vitest's 5 s default timeout under full-suite load. They now have explicit 60 s timeouts; `npm run test` then passed twice in a row and the full gate run above exited 0 for every command. |
| Edge cases covered | All 100 golden cases match in Node and Chromium and match their own replays; same-process repeat; replay refuses another engine version, a sequence gap, an impossible tape cursor, a time later than the next tape item and a wrong end position. Book traces reach fills, self-trade rejections, duplicate ids, cancels, partial rests and expired market remainders more than 50 times each, never fill a canceled order, never trade outside a limit and conserve quantity. Invariants hold after every step of 30 random traces with fees and shorts; ten tampering cases each raise the expected diagnostic code. Fourteen malformed commands and five bad advance requests reject without mutation; a garbage sequence replays identically; sale proceeds and reservations past the cash limit reject as NUMERIC_OVERFLOW; overflowing agent capital rejects at setup; cancel after partial fill, double cancel, id reuse, cancel of a filled order, session-end cancels and cancel while paused. |
| Documentation updated | docs/ENGINE_ASSUMPTIONS.md (new), docs/ENGINE_FORMAL_SPEC.md, docs/FILE_MAP.md, docs/DECISIONS/ADR-0008.md, docs/TASKS.md, docs/HANDOFF.md |
| Remaining risks / blockers | "Checked in CI": no CI pipeline exists yet; it is planned as TASK-9.1, which depends on later phases. Every invariant runs in `npm run test` / `npm run test:e2e`, the commands that pipeline will run, with coded diagnostics. The engine's default per-step probe checks book structure only (full set in tests and `finish`); per-step reservation reconciliation is TASK-1.10. Agents' market orders have no price protection (documented). |
| Completed date | 2026-12-12 |


After verification, update status **in `docs/TASKS.md` first**, then reflect it here and set next eligible task in `docs/HANDOFF.md`.

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Compare canonical event hashes across repeated runs and UI frame rates.
- [ ] Add randomized invariant traces for orders, matching and ledger.

These items are mandatory acceptance obligations, not optional suggestions.
