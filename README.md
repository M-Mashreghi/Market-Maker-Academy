# Market Maker Academy — Open-Source Browser Game

**Advanced English Edition — implementation blueprint with an early playable build (Phase 2; not a release).**

> Play a synthetic market maker. Quote both sides, face simulated order flow, manage inventory, understand execution and risk, and improve through interactive lessons and replay. Entirely free, open source and playable in the browser without an account when implemented.

## What this archive contains

A detailed, English-only engineering plan for Claude Code: **95 atomic tasks in 13 phases**, a deterministic simulation contract, 24 planned lessons, 10 planned scenarios, 60+ planned assessment questions, replay and security protocols, example JSON contracts, reference accounting fixtures, and reusable Claude Code skills. **The game itself is not yet implemented.**

## Get started

1. Open this folder in Claude Code and read [GETTING_STARTED.md](./GETTING_STARTED.md).
2. Run `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/next_task.py`.
3. Read [docs/START_HERE.md](./docs/START_HERE.md) and [CLAUDE.md](./CLAUDE.md).
4. Give Claude the prompt in [docs/AUTO_BUILD_PROMPT.md](./docs/AUTO_BUILD_PROMPT.md) or request the `/execute-task` workflow if installed.
5. Build task-by-task, record real proof in [docs/TASKS.md](./docs/TASKS.md) and [docs/HANDOFF.md](./docs/HANDOFF.md).

## Architecture

- **Runtime:** Vite, React and strict TypeScript; designed for GitHub Pages static deployment.
- **Simulation:** Pure deterministic TypeScript engine, integer price ticks and cash, price-time priority book, seeded market agents and virtual time.
- **Content:** Versioned JSON/TypeScript lesson, scenario and question catalogs, validated imports.
- **Persistence:** local-first IndexedDB with export/delete and graceful unavailable-storage mode.
- **Trust:** no broker integration, real-money order flow, account, subscription, mandatory API or telemetry. Community-shared scores are self-reported, not verified global results.

## Milestones

| Milestone | Outcome | Prerequisites |
|---|---|---|
| M0 Foundation | Repository, tests and static deployment proof | Phase 0 |
| M1 Playable Alpha | Guest play with real fills and result | Phases 1–2 |
| M2 Academy Beta | 24 lessons, 10 scenarios, objective exams | Phases 3–5 |
| M3 Replay Beta | Replay, diagnostics, local daily challenges | Phases 6–7 |
| M4 Release Candidate | English-only, accessible and offline-first | Phase 8 |
| M5 Public v1 | Open-source docs and authorized public deployment | Phase 9 |
| M6 Optional extensions | Strategy research and creator tools | Phases 10–12; new approval |

## Key documents

- [Product and user journey](./docs/PRODUCT.md) · [Player experience](./docs/PLAYER_EXPERIENCE.md)
- [Formal market engine](./docs/ENGINE_FORMAL_SPEC.md) · [System architecture](./docs/ARCHITECTURE.md)
- [Scenario bible](./docs/SCENARIO_BIBLE.md) · [Curriculum](./docs/CURRICULUM_BLUEPRINT.md) · [Exam protocol](./docs/ASSESSMENT_PROTOCOL.md)
- [Replay contract](./docs/REPLAY_PROTOCOL.md) · [Quality gates](./docs/QUALITY_AND_SECURITY_GATES.md) · [Security and privacy](./docs/SECURITY_AND_PRIVACY.md) · [Reporting a vulnerability](./SECURITY.md)
- [Task ledger](./docs/TASKS.md) · [Plan](./docs/PROJECT_PHASES_AND_TASKS.md) · [Change notes](./docs/PROJECT_UPGRADE_NOTES.md)

## Status and honesty

The archive includes specifications, machine-readable examples and blueprint validation scripts. The `src/` application plays full sessions in three modes locally (`npm install`, then `npm run dev`) and has unit and browser tests; lessons, exams and saved progress are not built, and there is no deployed demo. Claude Code should create and validate those incrementally. Do not replace genuine implementation with screenshots, placeholders or fabricated test reports.

## Licensing

The intended finished application is permissively licensed and free to use. The final license choice and third-party asset/license audit belong to TASK-9.4. No production license has been selected by this document alone.
