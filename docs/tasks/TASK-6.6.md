# TASK-6.6 — Import/export and client-side persistence

| Field | Value |
|---|---|
| **ID** | `TASK-6.6` |
| **Phase** | 6 — Replay, analytics and explainability |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-6.1](./TASK-6.1.md), [TASK-6.5](./TASK-6.5.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Make runs portable and protect user privacy.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **6.6.1** — Export versioned run JSON including action log and checksum.
- [x] **6.6.2** — Import with strict size limit, schema verification and migrations.
- [x] **6.6.3** — Store recent runs in IndexedDB with quota awareness.
- [x] **6.6.4** — Implement user-controlled clear all and data download.
- [x] **6.6.5** — Document no server upload by default.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Export/import replay reproduces same result.
- [x] Corrupt and oversize files are rejected safely.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Export/import replay reproduces same result.
- **Verification 2:** Corrupt and oversize files are rejected safely.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

| Item | Actual execution evidence |
|---|---|
| Files changed | src/features/runs/ (new: runFile.ts, runStore.ts, savedRuns.ts, SavedRunsPanel.tsx, runs.test.ts, SavedRunsPanel.test.tsx); src/core/sim/run.ts (`replayTimeline` also returns the final player view and the reveal, additive); src/features/replay/timeline.ts (`finishedRunOf`), ReplayScreen.tsx; src/features/result/ResultScreen.tsx and ResultPanels.tsx (saved runs in the comparison); src/features/analytics/compare.ts (`RunRules`); src/features/play/RunScreen.tsx and src/features/exams/DecisionExamSession.tsx (save finished runs); src/features/progress/ProgressScreen.tsx; src/test/no-upload.test.ts; e2e/saved-runs.spec.ts (new), classic-round.spec.ts, academy.spec.ts; docs/DATA_CONTRACTS.md, REPLAY_PROTOCOL.md, SECURITY_AND_PRIVACY.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1320 tests), `npm run build`, `npm run test:e2e` (39 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. First gate: two route tests and two browser tests still expected the old not-found text or a now-ambiguous storage sentence; updated to the new saved-run behavior (result and replay now load asynchronously from saved runs). |
| Scenario/fixture or E2E evidence | 6.6.1: a run file is `{format, formatVersion 1, checksum, record}` with the SHA-256 of the record's canonical JSON; the record holds the action log, seed, versions, end point and digests (unit test checks keys and checksum). Export then import then replay reproduces the same `RunResult`, events, final portfolio and reveal as the live run (unit test). 6.6.2: refused with a named reason and nothing saved: invalid JSON, a non-object, another format name, format version 0 or 2, unknown fields, a changed seed (checksum), an invalid field, a non-array action log, a file over 4 MB (checked before reading in the UI, and by length in the parser), a bundle over 20 runs or empty, one bad run inside a bundle, and a well-formed file whose actions do not reproduce its digests or that names another engine. A bare replay record (the TASK-6.1 shape) is migrated and reported. 6.6.3: finished runs (free play and timed exams) are saved as records, newest first, one per run id, at most 20, across store reloads; a refused write keeps the newer half and retries, then falls back to memory and says so; damaged entries are skipped and counted; a value from another schema version is left untouched. 6.6.4: My progress lists saved runs with Debrief, Replay, Download and Delete, downloads all as a bundle, and deletes all only after confirmation. 6.6.5: SECURITY_AND_PRIVACY.md states there is no upload; a test scans every shipped source file for network APIs and finds none. Browser test: a finished run survives a reload (debrief rebuilt from the saved record), downloads as a valid run file, is deleted, is imported again, a tampered copy is refused, and its replay verifies. |
| Security/accessibility notes | The saved-runs table has a caption, row headers and a focusable scroll region; Download and Delete buttons name their run; the file input has a visible label with the size limit; refusals are listed in an error message and successes announced in a status region; delete-all uses a labelled confirmation dialog. |
| Changes to contracts or ADRs | New run file and bundle format v1, IndexedDB key `runs` (DATA_CONTRACTS.md "Saved runs and run files"); core `replayTimeline` result gains `finalView` and `reveal` (additive; replay digests unchanged). |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
