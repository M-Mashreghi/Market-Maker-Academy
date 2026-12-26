# Claude Code execution handoff

**Project state:** Phases 0-8 are verified; Phase 9 (open-source release) is in progress. A Vite + React + strict TypeScript scaffold, domain type contracts, test infrastructure, a route catalog, design tokens, base UI components and a standard-library contract validator exist. Engine work has started: exact-price domain primitives (`src/core/domain`) the seeded PRNG, virtual clock and event queue (`src/core/engine`) a price-time order book (`src/core/orderbook`) a cash/inventory ledger (`src/core/portfolio`) the fair-value/news process (`src/core/market`) pre-trade risk rules (`src/core/risk`) pluggable market agents (`src/core/agents`) and a run orchestrator implementing `EngineApi` with replay digests, `replayRun` and coded run invariants (`src/core/sim`), verified by 100 golden replay cases in Node and Chromium, seeded property tests and adversarial reservation traces. **Phase 1 engine tasks 1.1-1.10 are all verified; phase sign-off is still pending.** The app shell, primary navigation and every catalog route exist with truthful empty states (TASK-2.1). Play offers Classic, Volatility Storm and Informed Traders with rules; Start opens a seeded run (`#/play/<mode>-<seed>`) at round 1, and the quote editor submits real limit orders through the game adapter, with a market depth table and a price history chart, and a session clock that runs, pauses, steps one 10-second round or ends early. The desk shows account value, fills linked to their orders, an event log, risk alerts and cancel buttons. A finished session leads to a debrief, kept in memory only, and the same seed can be played again. Optional tips explain the first order, fill and rejection (TASK-2.8). The academy renders validated lesson files from `content/` with safe markup, a glossary, reading progress, practice links and interactive labs that run the real engine (TASK-3.1). Levels 1 and 2 have six lessons (L01 to L06) on spreads, depth, expected value and quote width, with four labs and seven check questions (TASK-3.2). Levels 3 and 4 add L07 to L12 on spread capture, size, skew, limit orders, the time queue and partial fills; the order trace lab shows crossing limit orders, the queue and cancels on the real matching code (TASK-3.3). Levels 5 and 6 add L13 to L18 on equity, drawdown, limits, adverse selection, public news, volatility and competition, with before-and-after shock labs on the real engine (TASK-3.4). Levels 7 and 8 complete the 24 lessons: reference market makers, the Avellaneda-Stoikov model with its assumptions, reproducibility, backtest pitfalls and robustness across seeds (TASK-3.5). Learning progress (sections read, check-question answers, skills) is saved in IndexedDB, with a memory fallback, next-lesson advice, export and a confirmed reset on My progress (TASK-3.6). `docs/CURRICULUM_AUDIT.md` records the coverage matrix, the double checking of every worked example, scenario links and the review status of all 24 lessons (TASK-3.7). Scenarios are files in `content/scenarios` (schema v2) validated by both validators; game modes and the filterable Scenarios screen are built from them (TASK-4.1). S02 Tight or Wide? is playable; S01 and S02 have pinned fixture seeds, balance checks and instructor walkthroughs in `docs/scenarios/` (TASK-4.2). S03 Inventory Trap is playable; finished Informed Traders runs reveal the hidden value, private news and counterparties; every debrief splits profit or loss into spread earned and units held and lists objectives and risks (TASK-4.3). S05 Breaking News (with guided review checkpoints) and S06 Liquidity Drought are playable; scenarios may tune maker spread and order size per group (TASK-4.4). S07 Rival Market Maker explains trades lost to queue priority, and S08 Latency Challenge delays player commands by 2 s with an on-screen queue (TASK-4.5). All ten scenarios are playable: S09 switches volatility regimes and S10 is a three-chapter tournament scored per chapter; each scenario lists lessons to study first and has three pinned QA seeds (TASK-4.6). An acceptance matrix from 220 scripted runs shows every scenario completes, keeps its limits, hides private data until the debrief and guarantees no profit (TASK-4.7). Every scenario is pinned by version, content hash and reference traces, and scenario edits without a version bump fail the tests (TASK-4.8). Phase 4 is complete. Questions use schema v2 with numeric and order-entry types, hints and versions, graded without handing answer keys to views (TASK-5.1), deterministically with partial credit, numeric tolerances and units, and specific feedback (TASK-5.2). Eight level quizzes at `#/exams` with navigator, confirmation and review; scores saved locally (TASK-5.3). Two timed decision exams on fixed markets, scored by replay against risk and a reference strategy (TASK-5.4). Per-skill mastery with a minimum-evidence rule and review suggestions on My progress (TASK-5.5). 61 reviewed questions, a bank linter, quiz variants and a reviewer checklist (TASK-5.6). Grader adversarial audit, bounded inputs and an honest answer-secrecy notice (TASK-5.7). Verified replays with scrub, speed and fill jumps from the debrief (TASK-6.1). Performance and risk measures with definitions on the debrief (TASK-6.2). Reference bots with separate score vectors and documented normalization (TASK-6.3). Rule-based patterns with evidence and lesson links on the debrief (TASK-6.4). Benchmark table, run comparison, equity and position charts and a share summary (TASK-6.5). Saved runs in the browser with verified export and import, download and delete-all (TASK-6.6). Import hardening with a version policy and fuzz tests (TASK-6.7). Daily UTC challenge and local run history (TASK-7.1). Checked challenge codes and links (TASK-7.2). Local personal bests, achievements and daily streak (TASK-7.3). Reviewed community scenario import (TASK-7.4). Honest sharing with text, image, share sheet and source links (TASK-7.5). Daily fairness contract, time-zone tests, pinned links and one-file backup and restore (TASK-7.6). English copy reference, dollar formatting and English-only checks (TASK-8.1). Automated WCAG checks, keyboard-only path and phone desk summary (TASK-8.2). Motion and shortcut settings, risk announcements and reading-order tests (TASK-8.3). Offline play through a versioned service worker with an update prompt (TASK-8.4). Performance budgets on a 10k sample, a paged event log and frame-coalesced chart (TASK-8.5). Security audit, content security policy, delete-all control and dependency checks (TASK-8.6). Every browser suite green in Chromium, Firefox and WebKit, phone touch tests, known limitations and a signed release candidate checklist (TASK-8.7). English-only and static privacy gate on the built site (TASK-8.8). Phase 8 is complete. CI runs every check on pull requests, and every check passes in a fresh clone of GitHub main (TASK-9.1). The Pages workflow deploys each push to main after every gate and smoke-tests the live URL; live at https://m-mashreghi.github.io/Market-Maker-Academy/ (TASK-9.2). README with real screenshots, MIT license, contributing guide, code of conduct, templates and versioning policy are written and tested (TASK-9.3, 9.4). Version 1.0.0 released: audit, golden demo run, release notes, and tag `v1.0.0` on the deployed commit (TASK-9.5). Honest demo GIF, worked community scenario, support policy, good first issues and a maintainer release checklist (TASK-9.6). Every v1 task is verified. **See docs/TASKS.md for the verified task count.**

| Field | Value |
|---|---|
| Last verified task | TASK-9.6 (2026-12-26) |
| Active task | None. On 2026-12-22 the owner asked to continue through all remaining v1 phases (3 to 9) without waiting between tasks; Phases 10-12 stay out of scope. |
| Next eligible task | All v1 tasks are verified. Phases 10-12 are optional and need explicit owner approval (an RFC first). |
| Active milestone | Phase 3: interactive academy |
| Branch | `main`. Since 2026-12-12 the owner asked for direct pushes to `main` (no branches or PRs); never force-push. |
| Blockers | None. Owner step, not an agent step: enable GitHub Pages (Settings → Pages → Source: GitHub Actions) and run the "Deploy to GitHub Pages" workflow when they want the site published. |
| Test commands last run | `npm run typecheck`, `npm run lint`, `npm run test` (1440 tests), `npm run build`, `npm run test:e2e` (107 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on 2026-12-26 |
| Production deployment | Not deployed |

## Session log — 2026-12-26 (UTC), TASK-9.6
- Task: TASK-9.6 contributor onboarding and launch. Key files: `e2e/demo-video.spec.ts`, `examples/community/`, docs/SUPPORT.md, docs/GOOD_FIRST_ISSUES.md, docs/MAINTAINER_RELEASE_CHECKLIST.md.
- Decision: good first issues are drafted in the repository; opening them on GitHub is left to the owner.

## Session log — 2026-12-23 (UTC), TASK-9.1
- Task: TASK-9.1 continuous integration. Key files: `.github/workflows/ci.yml`, `config/workflows.test.ts`, `docs/CI.md`.
- Decision: CI runs on pull requests and manual start, not on each push, so direct pushes to main spend no Actions minutes.

## Session log — 2026-12-23 (UTC), TASK-8.8
- Task: TASK-8.8 English-only product and static privacy gate. Key file: `e2e/english-release.spec.ts`.
- Decision: engine rejection messages unchanged, since they are part of pinned replay digests.

## Session log — 2026-12-23 (UTC), TASK-8.7
- Task: TASK-8.7 Cross-browser quality and release candidate gate. Key files: `playwright.config.ts`, `docs/RELEASE_CANDIDATE.md`, `docs/KNOWN_LIMITATIONS.md`.
- Decision: everyday `test:e2e` stays Chromium plus phones; Firefox and WebKit run in `test:e2e:browsers` for release gates and CI.

## Session log — 2026-12-23 (UTC), TASK-8.6
- Task: TASK-8.6 Security, privacy and dependency review. Key files: `config/csp.ts`, `src/storage/eraseAll.ts`, `docs/SECURITY_AND_PRIVACY.md`.
- Decision: CSP as a build-only meta tag; no Dependabot file, since automatic pull requests are an owner setting.

## Session log — 2026-12-23 (UTC), TASK-8.5
- Task: TASK-8.5 Performance and rendering optimization. Key files: `docs/PERFORMANCE.md`, `src/test/performance.test.tsx`, `e2e/budgets.spec.ts`.
- Decision: no Web Worker; budgets set several times the loaded baseline.

## Session log — 2026-12-23 (UTC), TASK-8.4
- Task: TASK-8.4 Offline PWA and resilient storage. Key files: `config/serviceWorker.ts`, `src/app/offline.ts`.
- Decision: no PWA library; the worker is generated by a small Vite plugin, waits for the player's Reload to update, and matches with ignoreVary.

## Session log — 2026-12-23 (UTC), TASK-8.3
- Task: TASK-8.3 Reduced motion, screen reader and keyboard controls. Key files: `src/features/settings/`, `src/features/account/RiskAnnouncer.tsx`.
- Decision: desk shortcuts use Alt+Shift plus a letter and match on `KeyboardEvent.code`.

## Session log — 2026-12-23 (UTC), TASK-8.2
- Task: TASK-8.2 Responsive and accessibility audit. Key files: `e2e/accessibility.spec.ts`, `e2e/keyboard-path.spec.ts`, `src/features/desk/DeskSummary.tsx`.
- Decision: added the free dev dependency `@axe-core/playwright` (MPL-2.0) for automated checks; the phone summary is not sticky.

## Session log — 2026-12-23 (UTC), TASK-8.1
- Task: TASK-8.1 English-only editorial and content audit. Key files: `src/shared/format.ts`, `src/shared/terminology.ts`, `src/test/english-copy.test.tsx`.
- Decision: cash shows as dollars everywhere; prices stay in ticks with dollars beside them, and inputs stay in ticks.

## Session log — 2026-12-23 (UTC), TASK-7.6
- Task: TASK-7.6 Daily-challenge fairness and trust boundaries. Key files: `docs/DAILY_CHALLENGE.md`, `src/features/backup/backup.ts`.
- Decision: run files moved to format 1.1 only to add an optional `note`; the record schema is unchanged and 1.0 files still import.

## Session log — 2026-12-23 (UTC), TASK-7.5
- Task: TASK-7.5 Sharing UX and honest community design. Key file: `src/features/share/share.ts`.
- Decision: the share image is SVG text built locally (no canvas or network); the source link is on by default because it carries no personal data.

## Session log — 2026-12-23 (UTC), TASK-7.4
- Task: TASK-7.4 Community scenario import and sandboxing. Key file: `src/features/community/scenarioImport.ts`.
- Decision: community scenarios live in the tab only and never enter saved runs, history, achievements or the daily catalog.

## Session log — 2026-12-23 (UTC), TASK-7.3
- Task: TASK-7.3 Personal bests and local achievements. Key file: `src/features/history/achievements.ts`.
- Decision: a run is complete only if its session reached the scheduled end; early-ended runs are listed but never count.

## Session log — 2026-12-23 (UTC), TASK-7.2
- Task: TASK-7.2 Challenge share codes and deep links. Key file: `src/features/daily/challengeCode.ts`.
- Decision: codes are plain bounded text with check digits (no base64 JSON) so they fit a route parameter and can be read aloud.

## Session log — 2026-12-23 (UTC), TASK-7.1
- Task: TASK-7.1 Offline daily UTC challenge selection. Key file: `src/features/daily/daily.ts`.
- Decision: the daily seed embeds its day so any run id can be recognised as a daily run without extra state.

## Session log — 2026-12-23 (UTC), TASK-6.7
- Task: TASK-6.7 Replay hardening and malformed-import testing. Key file: `src/features/runs/runFile.ts`.
- Decision: fractional numbers stay allowed in action payloads (the engine logs refused commands exactly); precision loss is refused at the text level.

## Session log — 2026-12-23 (UTC), TASK-6.6
- Task: TASK-6.6 Import/export and client-side persistence. Key files: `src/features/runs/`.
- Decision: only replay records are stored or imported; any saved or imported run is re-simulated and must match every digest before it is shown.

## Session log — 2026-12-23 (UTC), TASK-6.5
- Task: TASK-6.5 Results, charts and run comparison. Key file: `src/features/result/ResultPanels.tsx`.
- Decision: the share summary shares the least by default; comparing runs requires identical rules.

## Session log — 2026-12-23 (UTC), TASK-6.4
- Task: TASK-6.4 Rule-based educational diagnostics. Key file: `src/features/analytics/diagnostics.ts`.
- Decision: every rule needs a minimum amount of data and carries a caveat; wording is checked for causal claims.

## Session log — 2026-12-23 (UTC), TASK-6.3
- Task: TASK-6.3 Reference bots and fair benchmark comparisons. Key files: `src/features/benchmark/bots.ts`, `src/test/benchmark.test.ts`.
- Decision: no single blended score; the relative result is withheld when the bots do not clearly beat doing nothing.

## Session log — 2026-12-23 (UTC), TASK-6.2
- Task: TASK-6.2 Performance analytics and risk metrics. Key files: `src/features/analytics/`.
- Decision: realized vs open results use FIFO lots so every amount is an exact integer and the parts add up to the profit or loss.

## Session log — 2026-12-23 (UTC), TASK-6.1
- Task: TASK-6.1 Event log serialization and replay controls. Key files: `src/features/replay/`, `replayTimeline` in `src/core/sim/run.ts`.
- Decision: replay by tape cursor in the core, not by time through the adapter, because only cursors reproduce every live cadence.

## Session log — 2026-12-23 (UTC), TASK-5.7
- Task: TASK-5.7 Assessment coverage and grader adversarial audit. Key files: `src/content/graderAudit.test.ts`, `src/features/academy/CheckQuestion.test.tsx`.
- Phase 5 complete.

## Session log — 2026-12-23 (UTC), TASK-5.6
- Task: TASK-5.6 Launch question set and grading audit. Key files: `content/questions/`, `scripts/question_lint.py`, `src/content/questionBank.test.ts`, `docs/QUESTION_REVIEW_CHECKLIST.md`.
- Decision: quiz variants reorder questions, not options, because many option lists have a natural numeric order.

## Session log — 2026-12-23 (UTC), TASK-5.5
- Task: TASK-5.5 Mastery scoring and practice recommendations. Key file: `src/content/mastery.ts`.
- Decision: minimum evidence is 2 attempted items with weight 4; mastery uses the last answer or exam score.

## Session log — 2026-12-23 (UTC), TASK-5.4
- Task: TASK-5.4 Timed decision-making examination. Key files: `src/features/exams/decisionExams.ts`, `src/features/exams/DecisionExamSession.tsx`.
- Decisions: the score is always computed from a replay of the recorded actions; the baseline is a fixed reference policy on the same seed; risk and drawdown points scale with participation so doing nothing cannot earn them.

## Session log — 2026-12-23 (UTC), TASK-5.3
- Task: TASK-5.3 Quiz experience, hints and review. Key files: `src/features/exams/QuizSession.tsx`, `src/features/exams/quizzes.ts`, `src/features/exams/screens.tsx`.
- Decision: one quiz per course level; unanswered questions score 0 and are not recorded as question attempts.

## Session log — 2026-12-23 (UTC), TASK-5.2
- Task: TASK-5.2 Deterministic MCQ and numeric grading. Key file: `src/content/grading.ts`.
- Decision: partial credit is +1 per right option and -1 per wrong option over the number of right options, floored at 0; progress still counts only fully right answers as correct.

## Session log — 2026-12-23 (UTC), TASK-5.1
- Task: TASK-5.1 Question bank and assessment schema. Key files: `src/content/grading.ts`, `src/content/schema.ts` (`validateQuestion`), `src/features/academy/CheckQuestion.tsx`, `specs/schemas/question-v2.schema.json`.
- Decisions: all shipped questions migrated to v2 (no v1 question was ever stored in progress, which keys attempts by id only); answer keys are kept out of views, honestly documented as not secret in a static app.

## Session log — 2026-12-23 (UTC), TASK-4.8
- Task: TASK-4.8 Scenario verification. Key files: `src/test/scenario-signatures.test.ts`, `src/features/result/debriefAll.test.tsx`, `docs/SCENARIO_ACCEPTANCE.md`.
- Decisions: the content hash uses sorted keys so formatting changes do not force a version bump; measured timings are recorded in the doc, while tests bound only event counts.

## Session log — 2026-12-23 (UTC), TASK-4.7
- Task: TASK-4.7 Scenario acceptance. Key files: `src/test/scenario-acceptance.test.ts`, `docs/SCENARIO_ACCEPTANCE.md`, `docs/templates/scenario-template.json`.
- Decisions: the matrix is generated from real runs and checked against the doc; S07 is lenient on profit, recorded in the review rather than retuned.

## Session log — 2026-12-23 (UTC), TASK-4.6
- Task: TASK-4.6 Advanced scenarios. Key files: `content/scenarios/scenario-S09.json`, `scenario-S10.json`, `src/features/result/debrief.ts` (`chapterResults`), `src/test/qa-seeds.test.ts`, `docs/QA_SEEDS.md`.
- Decisions: regimes are an optional engine-scenario field (absent means one regime, so old digests hold); chapters are time windows of one run, and the last closes on the engine result so chapters always add up.

## Session log — 2026-12-23 (UTC), TASK-4.5
- Task: TASK-4.5 Competition and latency. Key files: `src/app/gameAdapter.ts` (delayed command queue), `src/features/play/OnTheWay.tsx`, `src/features/result/debrief.ts` (`queueLosses`, `delaySummary`), `content/scenarios/scenario-S07.json`, `scenario-S08.json`.
- Decisions: the delay lives in the game adapter, not the engine, so run records and replays need no change; the model is a fixed delay for the player only, labelled as simplified in the rules, the run and the docs.

## Session log — 2026-12-23 (UTC), TASK-4.4
- Task: TASK-4.4 News and liquidity scenarios. Key files: `content/scenarios/scenario-S05.json`, `scenario-S06.json`, `src/app/sessionClock.ts` (checkpoints), `src/core/agents/agents.ts` (overrides), `docs/scenarios/S05.md`, `S06.md`.
- Decisions: checkpoints sit on round boundaries and only hold the practice clock; agent overrides are optional and additive.

## Session log — 2026-12-23 (UTC), TASK-4.3
- Task: TASK-4.3 Inventory and adverse-selection scenarios. Key files: `content/scenarios/scenario-S03.json`, `src/core/sim/run.ts` (`revealRun`), `src/features/result/RevealPanel.tsx`, `docs/scenarios/S03.md`, `docs/scenarios/S04.md`.
- Decisions: the reveal is a separate engine function guarded by status and revealPolicy, reached only through the adapter; fairness rules are generated from agent parameters.

## Session log — 2026-12-22 (UTC), TASK-4.2
- Task: TASK-4.2 Classic quoting scenarios S01-S02. Key files: `content/scenarios/scenario-S02.json`, `src/test/scenarioPolicies.ts`, `src/test/scenario-fixtures.test.ts`, `docs/scenarios/`.
- Decisions: baseline policies are tight (1 tick) and wide (6 ticks) quotes of 2 units re-quoted every 10 s with an 8-unit band; fixture seeds must match the run-link seed pattern.

## Session log — 2026-12-22 (UTC), TASK-4.1
- Task: TASK-4.1 Versioned scenario contract and loader. Key files: `content/scenarios/`, `src/content/scenarios.ts`, `src/content/scenarioRegistry.ts`, `docs/SCENARIO_AUTHORING.md`.
- Decisions: a scenario file wraps the unchanged engine scenario v1 fields with fees, shocks and player text; player rules are generated from numbers; modes are ordered easiest first.

## Session log — 2026-12-22 (UTC), TASK-3.7
- Task: TASK-3.7 Curriculum content and math audit. Key files: `docs/CURRICULUM_AUDIT.md`, `scripts/curriculum_matrix.py`, `scripts/tests/test_curriculum_math.py`.
- Decisions: the audit matrix is generated from content and checked in CI-able tests so it cannot drift; lesson numbers are verified by a Python implementation that shares no code with the app.

## Session log — 2026-12-22 (UTC), TASK-3.6
- Task: TASK-3.6 Offline progress and mastery tracking. Key files: `src/storage/backend.ts`, `src/content/progress.ts`, `src/content/learning.ts`, `src/features/progress/ProgressScreen.tsx`.
- Decisions: an unreadable saved record is never overwritten (only reset deletes it); progress is merged if the reader acts before storage finishes loading; no timestamps are stored.

## Session log — 2026-12-22 (UTC), TASK-3.5
- Task: TASK-3.5 Levels 7 and 8 lessons. Key files: `content/lessons/lesson-L19..L24.json`, `MarketSandboxLab.tsx`, `src/content/curriculum.test.ts`.
- Decisions: the sandbox lab gained an editable seed so research lessons can compare one quote across seeds; model formulas are optional, ASCII-only and each has a plain-English reading.

## Session log — 2026-12-22 (UTC), TASK-3.4
- Task: TASK-3.4 Levels 5 and 6 lessons. Key files: `content/lessons/lesson-L13..L18.json`, `src/content/curriculum.test.ts`.
- Decisions: worked examples for risk and news quote real engine runs on fixed seeds (found by probing), and the test re-runs them so a future engine change that alters them fails loudly instead of leaving stale numbers in lessons.

## Session log — 2026-12-22 (UTC), TASK-3.3
- Task: TASK-3.3 Levels 3 and 4 lessons. Key files: `content/lessons/lesson-L07..L12.json`, `src/features/academy/labs/orderTrace.ts`, `OrderTraceLab.tsx`.
- Decisions: the order trace lab was extended (limit price, queue book, cancel) instead of adding a new lab kind; lab seeds were chosen by probing the engine so each lab shows its point, and a test keeps that true.

## Session log — 2026-12-22 (UTC), TASK-3.2
- Task: TASK-3.2 Levels 1 and 2 lessons. Key files: `content/lessons/lesson-L02..L06.json`, `src/features/academy/labs/*`, `src/content/curriculum.test.ts`.
- Decisions: every lesson number is recomputed by a test rather than reviewed by eye only; the order-trace lab builds a fixed book and sends a real market order through the engine's matching code.

## Session log — 2026-12-22 (UTC), TASK-3.1
- Task: TASK-3.1 Lesson schema and interactive lesson renderer, one commit per subtask on `main`. Key files: `content/`, `src/content/*`, `src/features/academy/*`, `specs/schemas/lesson-v2.schema.json`.
- Decisions: lessons are data validated twice (Python offline, TypeScript at startup) and never rendered unvalidated; markup is parsed into React nodes, never HTML; labs use their own private engine run.

## Session log — 2026-12-16 (UTC), engine 0.3.0
- Owner-approved second fix before Phase 3: ordinary traders react to public headlines. Key files: `src/core/agents/observe.ts`, `src/core/market/fairValue.ts`, `src/test/news-reaction.test.ts`, [ADR-0010](./DECISIONS/ADR-0010.md).
- Decisions: the headline's authored impact is public to agents, the player sees only its text; quotes and trades from before the headline are stale. Golden replays regenerated on purpose.

## Session log — 2026-12-16 (UTC), engine 0.2.0
- Owner-approved fix between Phase 2 and Phase 3. Key files: `src/core/agents/agents.ts`, `src/core/sim/run.ts`, `src/test/agent-economics.test.ts`, [ADR-0009](./DECISIONS/ADR-0009.md).
- Decisions: takers have a bounded price tolerance; the inventory maker skews by its inventory change and is back in Informed Traders (S04 version 3); the engine owns the public mark and ignores the player's own orders. Golden replays were regenerated on purpose. The news gap found here was closed in engine 0.3.0.

## Session log — 2026-12-16 (UTC), TASK-2.8
- Task: TASK-2.8 Guided play hints and accessible event debrief. Key files: `src/features/coach/*`, `e2e/guided-play.spec.ts`.
- Decisions: the guide is an in-page panel, not an overlay on top of the desk; every explanation cites its event number. All Phase 2 tasks are done except the sign-off.

## Session log — 2026-12-16 (UTC), TASK-2.7
- Task: TASK-2.7 First complete Classic round. Key files: `src/features/result/*`, `src/features/coach/*`, `src/features/play/SeedForm.tsx`.
- Decisions: explained measures instead of one score; results live in memory until the storage tasks. Found: noise takers accept any price, so absurd quotes win; recorded in docs/ENGINE_ASSUMPTIONS.md and flagged in the debrief, engine fix pending.

## Session log — 2026-12-16 (UTC), TASK-2.6
- Task: TASK-2.6 Trade log, portfolio and risk panel. Key files: `src/features/account/*`.
- Decisions: live equity uses the engine's own final-mark rule on the public book, labelled with its source; explanations are buttons rather than hover tooltips.

## Session log — 2026-12-16 (UTC), TASK-2.5
- Task: TASK-2.5 Round controls and simulated clock. Key files: `src/app/sessionClock.ts`, `src/features/play/RoundControls.tsx`.
- Decisions: orders are accepted while time is held between rounds but refused while paused; practice caps catch-up at one second per tick, timed play does not.

## Session log — 2026-12-16 (UTC), TASK-2.4
- Task: TASK-2.4 Price chart and market depth view. Key files: `src/features/market/*`, `src/app/gameAdapter.ts`.
- Decisions: the adapter samples public prices after every engine event and notifies once per command, so rendering is throttled and simulation is not. Found and fixed on the way: the Informed Traders price collapsed to a few ticks in every seed because of the `inventory_maker` agent (82c0723, docs/ENGINE_ASSUMPTIONS.md).

## Session log — 2026-12-12 (UTC), TASK-2.3
- Task: TASK-2.3 Accessible bid/ask quote editor, one commit per subtask on `main`. Key files: `src/features/desk/*`, `src/app/gameAdapter.ts`.
- Decisions: the UI repeats engine pre-trade checks for early feedback, the engine stays the authority; a half-placed quote is canceled. Lesson: run `python scripts/check_plan.py` before each commit too (03f977d).

## Session log — 2026-12-12 (UTC), TASK-2.2
- Task: TASK-2.2 Guest onboarding and game mode selection, one commit per subtask on `main`. Key files: `src/features/play/*`, `src/app/screens.tsx`, `e2e/play-start.spec.ts`.
- Decisions: run id is `<mode>-<seed>` and rebuilds the run deterministically; Storm (S09) and Informed (S04) are provisional presets until Phase 4 scenarios; mode choice is a native radio group. Local Playwright workers capped at 4 after browsers were killed under low memory.

## Session log — 2026-12-12 (UTC), TASK-2.1
- Task: TASK-2.1 Application shell and navigation, one commit per subtask on `main`. Key files: `src/app/{AppShell,App,screens}.tsx`, `e2e/navigation.spec.ts`, `e2e/no-account.spec.ts`.
- Decisions: screens not yet built render the empty state from INFORMATION_ARCHITECTURE.md; focus moves to the `h1` only after a route change; Home's title is the bare app name. One unexplained e2e timeout run under load (not reproduced in four reruns).

## Session log — 2026-12-12 (UTC), TASK-0.6
- Task: TASK-0.6 Static deploy proof-of-concept, one commit per subtask, pushed directly to `main` at the owner's request. Key files: `config/basePath.ts`, `src/app/router.ts`, `src/app/App.tsx`, `.github/workflows/pages.yml`, `e2e/nested-path.spec.ts`, `docs/DEPLOYMENT.md`.
- Decisions: relative base by default, `MMA_BASE_PATH` for an absolute one; in-repo hash router instead of a router dependency; workflow is manual only and changes no repository settings. Lesson: UI commits run `npm run test:e2e` too (6cb787e broke an e2e expectation, fixed in bc995a4).

## Session log — 2026-12-12 (UTC), TASK-1.10
- Task: TASK-1.10 Order reservation and ledger reconciliation, one commit per subtask. Key files: `src/core/risk/risk.ts`, `src/core/sim/{explain,invariants,run}.ts`, `src/core/sim/{reservations,fees,adversarial}.test.ts`, `src/test/engineKit.ts`.
- Decisions: reservations stay derived from the book (per-order breakdown added); fee reservation at the higher rate; explanations built from the player view only; open orders rebuilt from events as an invariant; atomic quote command deferred (needs manifest schema v2). Lesson: gate every commit on check exit codes (`&&`), after ceb6024 was pushed with a timing-out test.

## Session log — 2026-12-12 (UTC), TASK-1.9
- Task: TASK-1.9 Determinism and invariant verification, one commit per subtask. Key files: `src/core/sim/{run,invariants}.ts`, `src/test/replayGolden.ts`, `src/test/replay-golden.json`, `e2e/replay-golden.spec.ts`, `docs/ENGINE_ASSUMPTIONS.md`.
- Decisions: replay seeks by tape cursor plus virtual time; golden digests pinned from Node and checked in Chromium; invariant failures carry codes; no CI yet (TASK-9.1), so "CI" means the project test commands today. Regenerate golden digests only on purpose with `UPDATE_GOLDEN=1`.

## Session log — 2026-12-12 (UTC), TASK-1.8
- Task: TASK-1.8 Market simulation orchestrator. Key files: `src/core/sim/*`, `src/core/types/engine-api.ts`, `src/core/types/errors.ts`, ADR-0008 addendum, `docs/ENGINE_FORMAL_SPEC.md`.
- Decisions: exogenous tape built once from the seed with a cursor; all orders (player and agent) share validation, risk, matching and trial-ledger accounting; player view drops private events, renumbers sequences and anonymizes counterparties; `error` is a terminal phase for failed invariants only; actions logged with virtual time and tape cursor for TASK-1.9 replay.

## Session log — 2026-12-12 (UTC), TASK-1.6
- Task: TASK-1.6 Pluggable market-agent system. Key files: `src/core/agents/*`, `docs/ENGINE_FORMAL_SPEC.md`.
- Decisions: agents are pure `decide()` functions over a restricted observation; only the informed agent gets a delayed fair-value signal; wake times are an exogenous seeded schedule; submitting intents and logging them as private events is the orchestrator's job (TASK-1.8).

## Session log — 2026-12-12 (UTC), TASK-1.7
- Task: TASK-1.7 Risk rules and position constraints. Key files: `src/core/risk/*`, `docs/ENGINE_FORMAL_SPEC.md`.
- Decisions: reservations are derived from resting orders, not stored; check order is position limit then cash/inventory; quote sides must each be covered alone; session end cancels and marks, no liquidation trades.

## Session log — 2026-12-12 (UTC), TASK-1.5
- Task: TASK-1.5 Fair value, volatility and news processes. Key files: `src/core/market/*`, `docs/ENGINE_FORMAL_SPEC.md`.
- Decisions: integer-only process with clamp; shocks move the anchor; fair value always private; observable mid in half-ticks from the book; shocks passed explicitly until the scenario schema has them.

## Session log — 2026-12-12 (UTC), TASK-1.4
- Task: TASK-1.4 Portfolio and cash ledger. Key files: `src/core/portfolio/*`, `docs/ENGINE_FORMAL_SPEC.md`, ADR-0008 addendum.
- Decisions: fees go to a non-tradable venue sink; realized/unrealized via FIFO lots with initial inventory as a lot at the opening mark; reservations deferred to TASK-1.7/1.10.

## Session log — 2026-12-12 (UTC), TASK-1.3
- Task: TASK-1.3 Price-time priority order book. Key files: `src/core/orderbook/*`, `docs/ENGINE_FORMAL_SPEC.md`.
- Decisions: self-trade policy is "reject incoming" (whole order, no mutation); the book emits `Execution` records without fees; run-wide id uniqueness is left to the orchestrator.

## Session log — 2026-12-12 (UTC), TASK-1.2
- Task: TASK-1.2 Seeded random generator and virtual clock. Key files: `src/core/engine/*`, `scripts/reference/prng_reference.py`, `docs/ENGINE_FORMAL_SPEC.md`.
- Decisions: PRNG state is an immutable value (draws return the next state); seed length counts code points; vectors are generated by the Python reference and must match the TypeScript engine.

## Session log — 2026-12-12 (UTC), TASK-1.1
- Owner decision: skip TASK-0.6 (GitHub Pages) for now and start the engine.
- Task: TASK-1.1 Exact-price market domain primitives. Key files: `src/core/domain/*`, `src/core/types/errors.ts`, `docs/DECISIONS/ADR-0008.md`.
- Decisions (ADR-0008): constructors return `Result<T>` and never throw for untrusted input; five additive error codes; fixed validation order for order requests.

## Session log — 2026-12-12 (UTC), TASK-0.7
- Task: TASK-0.7 Blueprint schemas, example contracts and validation.
- Key files: `scripts/contract_validator.py`, `scripts/verify_examples.py`, `scripts/tests/*`, `examples/invalid/*`, `examples/fixtures/{accounting-fees-short,fifo-limit-buy}.json`, `docs/DATA_CONTRACTS.md`.
- Decisions: validator fails closed on unsupported schema keywords; any shape change is a new `schemaVersion` because v1 uses `additionalProperties: false`; negative fixtures must fail with a recorded message fragment.
- Windows note: `npm run check:plan` uses `python3`, which is the Microsoft Store stub on the owner's machine; run `python scripts/...` directly.

## Session log — 2026-12-12 (UTC), TASK-0.5
- Task: TASK-0.5 Information architecture and visual system, run on the owner's local checkout (Windows, Node 24, Python 3.11).
- Key files: `docs/INFORMATION_ARCHITECTURE.md`, `src/app/routes.ts`, `src/styles/tokens.css`, `src/styles/global.css`, `src/shared/ui/*`, `src/test/tokens-contrast.test.ts`, `e2e/design-system.spec.ts`.
- Decisions: own typed route catalog (no router dependency yet; TASK-0.6 picks the static-safe router, TASK-2.1 wires it); integer inputs use `type="text"` + `inputMode="numeric"` with `parseIntegerInput` for locale independence; themes follow the system with a `data-theme` override.
- Note: `check_plan.py` rejects Arabic-script characters anywhere in source, including test literals; use `\u` escapes.

## Session log — 2026-12-12 (UTC), TASK-0.1–0.4
- Tasks: TASK-0.1, 0.2, 0.3, 0.4 completed as a user-requested bounded batch.
- Key files: `scripts/check_governance.py`, `package.json`, `vite.config.ts`, `eslint.config.js`, `tsconfig*.json`, `playwright.config.ts`, `e2e/smoke.spec.ts`, `src/app/*`, `src/core/types/*`, `src/test/*`, `docs/DECISIONS/ADR-0007.md`.
- Decisions: ADR-0007 fixes units, checked-arithmetic overflow policy, `mma-sfc32-v1` PRNG encoding (implement in TASK-1.2), the `PublicRunView` information boundary and the `GameAdapter` boundary.
- Tooling note: `scripts/check_plan.py` now counts `[x]` checklist items so completed task files still validate.
- Resume: `npm ci && npm run verify && npm run test:e2e`, then `python3 scripts/next_task.py`.

## Update after every atomic task
- UTC timestamp and actual task id.
- Branch/working-tree status and changed file paths.
- Exact commands executed, exit codes, tests/fixtures and failures.
- Reproduction steps for incomplete cases and unanswered design choices.
- Updated status ledger plus current or next task with verified dependency readiness.

## Resume guarantee
Read `CLAUDE.md`, inspect `git status`, `docs/TASKS.md`, actual code and the target task file. This handoff is a convenience, not permission to fabricate completion or skip unmet dependencies.
