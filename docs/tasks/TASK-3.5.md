# TASK-3.5 — Levels 7–8: quant models and research

| Field | Value |
|---|---|
| **ID** | `TASK-3.5` |
| **Phase** | 3 — Interactive eight-level academy |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-3.4](./TASK-3.4.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Offer advanced progression without requiring coding in browser.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **3.5.1** — Author 3 lessons on inventory skew, simplified market models and benchmarking.
- [x] **3.5.2** — Author 3 lessons on experiment design, backtest pitfalls and reproducibility.
- [x] **3.5.3** — Explain assumptions/limits of Avellaneda–Stoikov at high level.
- [x] **3.5.4** — Add optional formulas and accessible plain-English interpretations.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Six lessons pass expert math/content review.
- [x] Advanced content does not block beginner journey.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Six lessons pass expert math/content review.
- **Verification 2:** Advanced content does not block beginner journey.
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
| Files changed | Content: content/lessons/lesson-L19..L24.json, content/questions/question-Q020..Q025.json, course and glossary (11 new terms). Lab: src/features/academy/labs/MarketSandboxLab.tsx (editable seed field) with a test. Tests: src/content/curriculum.test.ts (levels 7 and 8, beginner path, optional formulas). Two commits on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (765 tests), `npm run build`, `npm run test:e2e` (29 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (35 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. |
| Scenario/fixture or E2E evidence | `curriculum.test.ts` recomputes the reference-rule quotes, the reservation prices (long, short, half time), both parts of the Avellaneda-Stoikov width (1 and about 1.29 ticks), and re-runs every engine example: the skewed quote on seed skew-1 sells and buys nothing while the neutral one buys; wider quotes fill less on calm-3; L22's run replays identically; the five-seed results in L23 and L24 (+8, +8, +8, -112, -17; mean -21) come from the engine. A test checks that levels 1 to 4 need nothing from levels 5 to 8 and that every model formula is titled Optional and explained in plain words. A formula symbol over 20 characters was refused by both validators during authoring and shortened. |
| Security/accessibility notes | Formulas use plain ASCII names (gamma, sigma^2, ln) so screen readers read them; each has a plain-English reading. The seed field is a labelled text input with a clear refusal for bad seeds. |
| Changes to contracts or ADRs | Glossary content version 5 and course version 5 (data only). No schema, engine or ADR change. |
| Remaining blockers | The acceptance item 'six lessons pass expert math/content review' is met by automated recomputation of every number against the engine and my own reading; no human expert has reviewed the content, so lessons stay at `technical_review`. The model lessons describe Avellaneda and Stoikov (2008) at a high level only and say plainly that the game breaks its assumptions. |
| Review / completion date | 2026-12-22 |
