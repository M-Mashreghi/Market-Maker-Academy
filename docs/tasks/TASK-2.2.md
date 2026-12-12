# TASK-2.2 — Guest onboarding and game mode selection

| Field | Value |
|---|---|
| **ID** | `TASK-2.2` |
| **Phase** | 2 — Playable browser game and market terminal |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P0 core |
| **Dependencies** | [TASK-2.1](./TASK-2.1.md), [TASK-1.8](./TASK-1.8.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Get a new user into a playable scenario without friction.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **2.2.1** — Create Play Now entry with quick-start explainer.
- [x] **2.2.2** — Provide Classic, Storm and Informed Traders mode cards.
- [x] **2.2.3** — Display difficulty, goal, estimated play length and rules.
- [x] **2.2.4** — Create deterministic seed and version record in run metadata.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] First round reachable without sign-up.
- [x] Mode selection roundtrips to scenario/run.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** First round reachable without sign-up.
- **Verification 2:** Mode selection roundtrips to scenario/run.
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
| Files changed | src/features/play/QuickStart.tsx, ModePicker.tsx, ModeDetails.tsx, PlayScreen.tsx, RunScreen.tsx, modes.ts, runSetup.ts (new) with modes.test.ts, runSetup.test.ts, PlayScreen.test.tsx, RunScreen.test.tsx; src/app/screens.tsx and screens.test.tsx (Play and trading desk use the new screens); src/styles/global.css (mode cards, facts list); e2e/play-start.spec.ts (new); e2e/no-account.spec.ts; playwright.config.ts (local workers capped at 4); docs/INFORMATION_ARCHITECTURE.md (run id format). Commits on `main`: 5a86021 (2.2.1), 1c2cdab (2.2.2), b201e3c (2.2.3), 06d3e47 (2.2.4), then this log. |
| Commands and exit codes | `npm run typecheck` (exit 0); `npm run lint` (exit 0); `npm run test` (exit 0, 557 tests); `npm run build` (exit 0); `npm run test:e2e` (exit 0, 17 tests); `python scripts/check_plan.py` (exit 0); `python scripts/verify_examples.py` (exit 0); `python scripts/check_governance.py` (exit 0); `python -m unittest discover -s scripts/tests` (exit 0, 30 tests); `python scripts/reference/prng_reference.py` (exit 0). Failures on the way, none committed: a reload comparison used `toHaveText` on multi-line text (fixed to compare `innerText`); two navigation tests failed with "Protocol error ... session closed" because eight parallel Chromium workers ran with about 1.8 GB of free memory. Local workers are now capped at 4; with that cap every later run passed. |
| Scenario/fixture or E2E evidence | Each mode starts a run that reaches `finished` under `strictInvariantProbe`; each mode's rules text is checked against its scenario's cash, limits, shorting, fees and session length; public text never contains a private shock's headline, size or time. Run ids round-trip for all modes; malformed ids (no dash, unknown mode, short, upper-case, underscore) give actionable messages; the same run id gives identical player views at 30 s and a different seed does not. E2E: Home → Play free → arrow key to Volatility Storm → rules show 90 s session → Start → `#/play/storm-<12 hex>` with "round 1 is ready", run record S09 v1 and the seed; reload shows identical content; Back returns to Play; two Starts get different seeds. |
| Security/accessibility notes | Mode choice is a native radio group with a legend (arrow keys, announced selection); details use a description list; Start is a native button. Run ids are validated before use and shown only as text. Randomness is confined to `newSeed` via an injected source (`crypto.getRandomValues` in the UI); core stays pure. Starting values on the trading desk come from the engine's player view only. |
| Changes to contracts or ADRs | New run id format `<mode>-<seed>` for `#/play/:runId` (INFORMATION_ARCHITECTURE.md). Storm (S09) and Informed Traders (S04) are provisional in-code presets using the ids planned in GAME_DESIGN.md; the reviewed scenario files from TASK-4.3 and TASK-4.6 must replace them. Shocks stay in engine options until the scenario schema has a field for them. |
| Remaining blockers | None for this task. Trading is not possible yet: the trading desk says the quote editor is not built (TASK-2.3). The run is rebuilt from its id on every visit and player actions are not stored yet, so a reload returns to round 1 (persistence is TASK-6.6). |
| Review / completion date | 2026-12-12 |
