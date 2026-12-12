# Claude Code operating rules — Market Maker Academy

**This repository is an English-only implementation blueprint.** No game, test suite, hosted demo or production release is implemented by the blueprint alone. Never claim otherwise.

## Mission
Build a polished **free, open-source, no-signup, browser-based market-making game and academy**. A novice can play immediately and learn from true simulated fills and risk events. No paid feature, backend dependency, broker connection, real money, tracking or account in v1.

## Session start (mandatory)
1. Inspect repository files and `git status`. Read `docs/RULES.md`, `docs/TASKS.md`, `docs/HANDOFF.md`, `docs/START_HERE.md`.
2. Read domain and stage-specific specs: `docs/ENGINE_FORMAL_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/QUALITY_AND_SECURITY_GATES.md` and current `docs/tasks/TASK-X.Y.md`.
3. Run `python scripts/check_plan.py` and `python scripts/next_task.py`. Default to first eligible unfinished **v1** task; optional RFC tasks require explicit approval.
4. Complete one atomic task, with focused code, tests, acceptance results and truthful log. Continue to next eligible task only after gate success.
5. Update task file verification evidence, `docs/TASKS.md` and `docs/HANDOFF.md`. End each task with scope/files/tests/blockers/next task.

## Absolute architecture rules
- `src/core` must be pure deterministic TypeScript: no React, DOM, storage, network, `Date.now`, `Math.random`, random wall-clock scheduling.
- Use integer price ticks, integer quantities and cash minor units; overflow and invalid values reject before mutation.
- Real book fills only: price-time FIFO, partial fill, cancel, resting-order trade price, risk reservations, explicit fees and conservative balance checks.
- Scenario version + engine version + seed + normalized actions = same canonical events and result; record replay digests.
- Private informed-agent data never leaks to player-visible view before authorized reveal.
- No fake P&L, no “winning guarantee,” no “verified global ranking” from static client scores.
- Browser-local and static deploy, no mandatory server or API; imported data is bounded schema-validated **data only**.
- All UI copy, docs, task specs, code comments, filenames, samples and agent handoffs MUST be English only. Do not create translation files or non-English guides.
- Accessibility is a product requirement: keyboard, semantics, labels, motion, responsive layouts and useful errors.

## Task Definition of Done
A task can be checked `[x]` only when all subtasks and acceptance checks pass, relevant tests are written and actually executed, no known regression remains, and verification log contains exact commands and exit codes. Mark `[-]` when work or a blocker remains. `docs/TASKS.md` is status authority; `docs/tasks/index.json` is dependency catalog.

## Verification after app scaffolding
Run available commands including `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`; Playwright when relevant. The plan-only package uses `python scripts/check_plan.py` and `python scripts/verify_examples.py`. **Never report unexecuted commands as passing.**

## Approval boundaries
Do not push, deploy, create public releases, install paid dependencies or change remote GitHub settings without explicit authorization. Adding backend, telemetry, real-money integrations, code execution, live data, multiplayer or authoritative scoreboard requires a new ADR and user approval.

## Planned task sources
- `docs/PROJECT_PHASES_AND_TASKS.md`: overview and intent
- `docs/tasks/TASK-X.Y.md`: implementation detail
- `docs/TASKS.md`: checkboxes and actual execution status
- `docs/HANDOFF.md`: what to resume
- `docs/RELEASE_GATES.md`: scope and milestone conditions
- `.claude/skills/`: reusable execution, QA, authoring and review workflows

Always favor real functionality and verifiable quality over the number of tasks marked complete.
