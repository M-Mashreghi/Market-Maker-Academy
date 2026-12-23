# TASK-7.6 — UTC daily challenge and local-score fairness

| Field | Value |
|---|---|
| **ID** | `TASK-7.6` |
| **Phase** | 7 — Daily challenge and shareable play |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Release** | `v1` |
| **Dependencies** | [TASK-7.5](./TASK-7.5.md), [TASK-6.7](./TASK-6.7.md) |
| **Implementation rules** | [CLAUDE.md](../../CLAUDE.md), [RULES.md](../RULES.md) |

## 1. User value and intent
Prevent misleading competition claims and timezone drift.

## 2. Preconditions and boundaries
Before editing, inspect actual source, dependency status, architecture contracts and the task ledger. For an optional RFC task, request explicit scope approval before implementing any feature; preparing a proposal alone must not be labeled implemented.

## 3. Concrete subtasks
- [x] **7.6.1** — Document daily seed derivation and versioning.
- [x] **7.6.2** — Test dates at 00:00 UTC and local timezone boundaries.
- [x] **7.6.3** — Validate local challenge share links across rebuilds.
- [x] **7.6.4** — Label score exports as unverified and self-reported.
- [x] **7.6.5** — Document clock manipulation/offline limitations.
- [x] **7.6.6** — Offer no-login recovery and easy replay controls.

## 4. Deliverables
- Focused implementation or RFC/design artifact; tests and examples; updated domain contracts; reviewable diff.
- Link every new behavior to relevant user flow, security boundary and run-manifest field if applicable.

## 5. Acceptance criteria
- [x] Same UTC date and versions yield same challenge seed.
- [x] UI never claims trusted global rank.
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
| Files changed | docs/DAILY_CHALLENGE.md (new), docs/DATA_CONTRACTS.md, docs/FILE_MAP.md; src/features/backup/backup.ts, BackupPanel.tsx, backup.test.tsx (new); src/content/progress.ts (`restore`), src/features/history/historyStore.ts (`replace`), src/features/progress/ProgressScreen.tsx; src/features/runs/runFile.ts (format 1.1 with `note`) and its tests; src/features/daily/DailyScreen.tsx (Replay link); src/test/daily-timezones.test.ts, challenge-links.test.ts, challenge-links.json (new); e2e/daily.spec.ts, saved-runs.spec.ts. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1371 tests), `npm run build`, `npm run test:e2e` (45 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. The first browser run opened the wrong route for My progress (`#/stats` is correct). The gate then caught a lint error in a test and a browser test still expecting format version 1; both fixed. |
| Scenario/fixture or E2E evidence | 7.6.1: docs/DAILY_CHALLENGE.md states the hash input, scenario and seed rules, id, open and close times, valid days and the versioning policy (pinned catalog versions, a new `v2` prefix and start day for any change). 7.6.2: a Node test runs the derivation under seven time zones (UTC+14, UTC-11, +3:30, -3:30, +5:45, Lord Howe's half-hour daylight saving) at midnight, a millisecond before, a leap day and daylight-saving changeovers; local dates really differ while every challenge matches, and the challenge switches at exactly 00:00:00.000 UTC. Browser tests in Kiritimati and Pago Pago at the same instant show the same day and run. 7.6.3: 15 pinned challenge links (daily days from 2026 to 2099 and one per mode) must open as the same run and daily day; entries are only ever added. 7.6.4: run files are now format 1.1 with a self-reported `note`; 1.0 and whole-number files still import, and a malformed note is refused; backups carry their own note; history is labelled not verified. 7.6.5: the doc covers clock changes (a personal, unverified streak; no shared ranking to game), offline use and storage clearing. 7.6.6: a backup round-trips progress, history and saved runs into empty stores and a fresh browser; damaged files (bad JSON, wrong format, newer major, damaged progress, a tampered saved run) are refused without touching current data; damaged history entries are left out and counted; the daily history table links Debrief, Replay and Play again. Acceptance: same UTC date and versions give the same seed in every zone; no global rank anywhere. |
| Security/accessibility notes | The backup section has a heading, a labelled file input with its limit, a confirmation dialog stating exactly what will be replaced, and announced results and refusals. |
| Changes to contracts or ADRs | docs/DAILY_CHALLENGE.md; backups and run-file 1.1 in docs/DATA_CONTRACTS.md. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Related specifications
- [Formal simulation contract](../ENGINE_FORMAL_SPEC.md)
- [Release quality gates](../QUALITY_AND_SECURITY_GATES.md)
- [Project start guide](../START_HERE.md)
