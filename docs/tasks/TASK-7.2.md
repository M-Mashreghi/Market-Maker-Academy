# TASK-7.2 — Challenge share codes and deep links

| Field | Value |
|---|---|
| **ID** | `TASK-7.2` |
| **Phase** | 7 — Daily challenges and community-friendly sharing |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-7.1](./TASK-7.1.md), [TASK-6.6](./TASK-6.6.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Let users send challenges to friends without accounts.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **7.2.1** — Define compact versioned seed/scenario challenge code.
- [x] **7.2.2** — Validate and bound decoded parameters to prevent crashes.
- [x] **7.2.3** — Support link open via hash router on GitHub Pages.
- [x] **7.2.4** — Separate challenge link from unverified score claims.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Copied challenge link restores identical challenge.
- [x] Malformed or hostile codes are rejected.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Copied challenge link restores identical challenge.
- **Verification 2:** Malformed or hostile codes are rejected.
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
| Files changed | src/features/daily/challengeCode.ts, ChallengeScreen.tsx (new) with challengeCode.test.ts and ChallengeScreen.test.tsx; src/features/share/CopyField.tsx (new); src/features/daily/DailyScreen.tsx (challenge link per day); src/features/result/ResultPanels.tsx (summary option is now a challenge link with the seed) and its test; src/app/routes.ts (`challenge` route), screens.tsx; docs/INFORMATION_ARCHITECTURE.md (route table), REPLAY_PROTOCOL.md; e2e/daily.spec.ts. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1347 tests), `npm run build`, `npm run test:e2e` (41 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. None. |
| Scenario/fixture or E2E evidence | 7.2.1: `c1_<mode>_<version>_<seed>_<check>` round-trips for every scenario at the longest seed and stays within 64 characters; invalid inputs to the encoder throw. 7.2.2: a changed seed (check digits), version 2, a truncated code, an unknown scenario, 65 characters, empty and non-text inputs are refused with a reason; an older scenario version decodes with `sameVersion` false and the screen warns that results are not comparable; 2,000 seeded random and mutated codes never throw and only the original decodes. 7.2.3: the link is the page address plus `#/challenge/<code>` (any existing hash is dropped) and the router matches it; the browser test copies the link from the daily page, opens it in a fresh page, reaches the same run id, and a changed link is refused. 7.2.4: the challenge screen states the link carries no score, name or progress, and shows no money figure; the debrief summary's challenge link carries only the market. |
| Security/accessibility notes | Challenge links are in labelled read-only fields with a Copy button whose result is announced; when copying is blocked the text is selected and the reader is told to copy it. |
| Changes to contracts or ADRs | Challenge code v1 and the `#/challenge/:code` route (REPLAY_PROTOCOL.md, INFORMATION_ARCHITECTURE.md). |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
