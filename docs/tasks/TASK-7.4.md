# TASK-7.4 — Community scenario import and sandboxing

| Field | Value |
|---|---|
| **ID** | `TASK-7.4` |
| **Phase** | 7 — Daily challenges and community-friendly sharing |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-4.1](./TASK-4.1.md), [TASK-6.6](./TASK-6.6.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Permit safe non-code user-generated challenges.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **7.4.1** — Create local JSON scenario import and validator.
- [x] **7.4.2** — Apply strict limits to object sizes, agent count and complexity.
- [x] **7.4.3** — Prohibit executable JS, external URLs and data exfiltration.
- [x] **7.4.4** — Show safety review/confirmation before running imported content.
- [x] **7.4.5** — Add export schema template for community contributions.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Untrusted scenario never executes code.
- [x] Oversized input and extreme parameters fail safely.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Untrusted scenario never executes code.
- **Verification 2:** Oversized input and extreme parameters fail safely.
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
| Files changed | src/features/community/scenarioImport.ts, CommunityPanel.tsx (new) with scenarioImport.test.ts and CommunityPanel.test.tsx; content/templates/scenario-S90.json (new); src/features/play/modes.ts (`registerCommunityMode`, `communityModes`, `isShippedMode`); src/features/runs/savedRuns.ts and src/features/history/achievements.ts (community runs are not saved or counted); src/features/scenarios/ScenariosScreen.tsx and its test; docs/COMMUNITY_SCENARIOS.md (new), docs/FILE_MAP.md; e2e/daily.spec.ts, academy.spec.ts. Two commits on `main` (the second renames the template so the content validator checks it as a scenario), then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1363 tests), `npm run build`, `npm run test:e2e` (42 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. First gate: an existing browser test counted every level-2 heading on the Scenarios screen, which now includes the community panel; it now counts scenario headings only. In tests I also corrected an agent type name and the first-regime rule in my own fixtures. The task-end gate then failed: `verify_examples.py` refused the template's file name (content files must start with a known kind) and the plan-copy test found a doc link into `content/`; I renamed the template to scenario-S90.json (now validated as a scenario by the Python validator too), removed the link, and added both Python checks to my per-commit gate. |
| Scenario/fixture or E2E evidence | 7.4.1: the published template passes the import, plays to its full 120 s session once registered, and its run links parse; a community mode can never replace a shipped one. 7.4.2: files over 32 KB (also by UTF-8 bytes), nesting over 6 levels, a 17-digit number, invalid JSON, schema version 1, an unknown agent type and unknown properties are refused; community limits refuse 360 s, 21 agents, activity 121 and a regime volatility of 201. 7.4.3: links (`https://`, `ftp://`, `www.`), `javascript:`, `data:` and markup (`<`, `>`) anywhere, including object keys, are refused with the path; files are read with `JSON.parse` only. 7.4.4: the review shows title, summary, goal and public numbers with a warning; hidden shocks are counted, their headlines never shown; Discard leaves nothing registered; only "Play this scenario" registers it and opens a run. 7.4.5: the template downloads from the screen and is documented in docs/COMMUNITY_SCENARIOS.md with limits and safety rules. Also refused: shipped ids and mode ids, mode ids with digits, unknown prerequisite lessons. Browser test: download the template, import it, review, play. |
| Security/accessibility notes | The file input has a visible label with the size limit; refusals are listed in an error message; the review is a labelled region with plain-text facts and explicit Play and Discard buttons. |
| Changes to contracts or ADRs | Community scenario file rules, limits and lifecycle in docs/COMMUNITY_SCENARIOS.md. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |
