# TASK-6.7 — Replay hardening and malformed-import testing

| Field | Value |
|---|---|
| **ID** | `TASK-6.7` |
| **Phase** | 6 — Replay, analytics and debugging |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Release** | `v1` |
| **Dependencies** | [TASK-6.6](./TASK-6.6.md), [TASK-0.7](./TASK-0.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Defend against corrupt or malicious user-provided replay files.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **6.7.1** — Add schema major/minor upgrade policy.
- [x] **6.7.2** — Validate file bytes, nesting, event count, ID lengths.
- [x] **6.7.3** — Reject unsafe numeric precision and impossible timestamps.
- [x] **6.7.4** — Fuzz imports with malformed ordered action logs.
- [x] **6.7.5** — Recompute imported totals instead of trusting score claims.
- [x] **6.7.6** — Implement digest mismatch error flows and version migration tests.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] Replay import never executes code.
- [x] Corrupt replay cannot alter unrelated saved progress.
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
| Files changed | src/features/replay/replayRecord.ts (`scanJsonText`, `MAX_JSON_DEPTH`, end tape position check), timeline.ts (`digestMismatch`, session-length check); src/features/runs/runFile.ts (`readFormatVersion`, `RUN_FILE_MINOR`, version policy, UTF-8 byte check, pre-parse scan); src/features/runs/importHardening.test.ts (new); src/features/replay/replay.test.ts and src/features/runs/runs.test.ts (named digest messages); docs/DATA_CONTRACTS.md, REPLAY_PROTOCOL.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1330 tests), `npm run build`, `npm run test:e2e` (39 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. One draft test swapped two actions that share a timestamp and tape position, which is a valid order; I changed it to a pair that is really out of order. |
| Scenario/fixture or E2E evidence | 6.7.1: versions 1, "1.0" and newer minors are read (a 1.4 file's extra `score` and `pnlMinor` are ignored and reported); "2", "2.1", "v1", "01.0.0", empty, -1, null, true and 1.5 are refused; unknown fields at a known minor are refused; a bare replay record migrates to an identical record. 6.7.2: size is measured in UTF-8 bytes (a 1.4-million-character text of 3-byte characters is refused although its length is under the limit); nesting over 8 levels, including 100,000 levels, is refused before parsing; brackets and digits inside strings are ignored; 50,001 actions, a 65-character id, a 257-character seed and a 65-character order id are refused with the field named. 6.7.3: 9007199254740993, 0.30000000000000004 and a 20-digit fractional end time are refused before parsing; 1e400 is refused as not a whole number; a quantity of 1e20 is refused; an end before the last action's time or tape position, actions out of time order, an end after a day, and (at replay) an end after the 120,000 ms session are refused. 6.7.4: 160 seeded structural mutations of the action log (swap, duplicate, delete, time shift, tape shift, kind, seq, quantity, price) and 400 seeded byte mutations of a run file never throw; every accepted case is byte-identical to the original record. 6.7.5: score or P&L fields in a file or record are refused, and when ignored under a newer minor the shown result is the re-simulated one. 6.7.6: a failed replay names the first differing digest (starting state, events, or final result). Acceptance: imports use `JSON.parse` only, nothing executes; a refused import and an unreadable saved-run value leave learning progress and other saved runs unchanged (shared-backend test). |
| Security/accessibility notes | No UI change; refusal texts shown in the import panel name the field or rule. |
| Changes to contracts or ADRs | Run file version policy and hardening limits in DATA_CONTRACTS.md "Run file versions and import hardening"; REPLAY_PROTOCOL.md limits updated. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
