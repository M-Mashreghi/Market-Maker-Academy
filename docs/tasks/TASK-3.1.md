# TASK-3.1 — Lesson schema and interactive lesson renderer

| Field | Value |
|---|---|
| **ID** | `TASK-3.1` |
| **Phase** | 3 — Interactive eight-level academy |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-2.1](./TASK-2.1.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/content/ and docs/` |

## 1. User value and intent

Make curriculum authored as reusable data rather than components per lesson.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **3.1.1** — Define course, chapter, lesson, concept, question and interactive block schema.
- [x] **3.1.2** — Create lesson renderer with Markdown-safe content controls.
- [x] **3.1.3** — Support prev/next, prerequisites, reading progress and glossary.
- [x] **3.1.4** — Build interactive examples tied to a sandboxed engine instance.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Invalid content fails schema validation.
- [x] A generic renderer displays two fixture lesson types.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Invalid content fails schema validation.
- **Verification 2:** A generic renderer displays two fixture lesson types.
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
| Files changed | Contracts: specs/schemas/{lesson-v2,course-v1,glossary-v1}.schema.json; scripts/contract_validator.py, verify_examples.py and their tests; examples/invalid/lesson-L01-v2-*.json. Content: content/{course-academy,glossary-terms}.json, content/lessons/lesson-L01.json, content/questions/question-Q001.json. App: src/content/{schema,academy,content,markup,progress}.ts(x) with tests; src/features/academy/{LessonView,LessonPage,AcademyIndex,GlossaryTerm,screens,useReadingProgress}.tsx, labs/{LabBlock,QuoteSpreadLab,MarketSandboxLab}.tsx with tests and two fixture lessons; src/app/screens.tsx; e2e/academy.spec.ts, e2e/navigation.spec.ts. Four commits on `main`, one per subtask, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (721 tests), `npm run build`, `npm run test:e2e` (26 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (34 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. On the way, one browser test expected the old empty lesson screen and one of my own fixtures used `<b` in its text, which the validator rejected; both were fixed. |
| Scenario/fixture or E2E evidence | Invalid content fails in both validators with the same messages: HTML in text, a crossed lab quote and an incomplete formula (negative fixtures), plus unresolved prerequisites, terms, questions, scenarios and labs this version cannot show. The generic renderer shows two fixture lesson types (a reading lesson and an engine lab lesson) and the shipped L01. The sandbox lab gives exactly the fills of a free-play run with the same seed and quote. Browser test: Academy to L01, change the lab, open a glossary term, read progress moves, Play Classic opens a run. |
| Security/accessibility notes | Content is never turned into HTML: every text is a React text node, so lesson files cannot inject markup or script. Glossary terms are buttons with `aria-expanded`, not hover tooltips; each block is a labelled section with an h2; lab results use a status region; prerequisites advise and never lock. |
| Changes to contracts or ADRs | New lesson schema v2, course v1 and glossary v1, recorded in docs/DATA_CONTRACTS.md. `PLAYABLE_SCENARIO_IDS` and `modeForScenario` added to the play modes. No ADR: the content layer adds no backend, storage or engine change. |
| Remaining blockers | None. Reading progress lasts only for the open tab; saving it in the browser is TASK-3.6. Only L01 is authored; L02 to L24 follow in TASK-3.2 to 3.5. Check questions are validated and linked but not yet asked in the lesson; the quiz experience is TASK-5.3. The order_trace and expected_value labs are defined in the schema but refused by the app until a lesson needs them. |
| Review / completion date | 2026-12-22 |
