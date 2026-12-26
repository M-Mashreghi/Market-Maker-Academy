# Project file map and navigation

This is an **implementation-ready, documentation-only blueprint**, not yet a working game. It contains **95 tasks, 459 concrete numbered subtasks and 13 phases**.

## Entry points
- [README](../README.md): what the project is and release milestones.
- [Getting started](../GETTING_STARTED.md): exact instructions to give Claude Code.
- [Claude Code rules](../CLAUDE.md): persistent non-negotiable guardrails.
- [Start here](./START_HERE.md): document read order and source of truth.
- [Auto-build prompt](./AUTO_BUILD_PROMPT.md) and [continue prompt](./CONTINUE_PROMPT.md).
- [Task ledger](./TASKS.md): authoritative completion status.
- [Full task plan](./PROJECT_PHASES_AND_TASKS.md) and [phase gates](./PHASES.md).

## Domain documents
- [Formal market engine](./ENGINE_FORMAL_SPEC.md), [engine assumptions and known limitations](./ENGINE_ASSUMPTIONS.md) and [agent/regime models](./AGENT_AND_MARKET_MODELS.md).
- [Data contracts](./DATA_CONTRACTS.md) and [replay protocol](./REPLAY_PROTOCOL.md).
- [Player experience](./PLAYER_EXPERIENCE.md), [game design](./GAME_DESIGN.md), [scenarios](./SCENARIO_BIBLE.md).
- [Curriculum](./CURRICULUM_BLUEPRINT.md), [assessment protocol](./ASSESSMENT_PROTOCOL.md), [scoring](./SCORING.md).
- [Security and privacy: audit, stored data and deletion, content security policy, supply chain](./SECURITY_AND_PRIVACY.md); [vulnerability reporting](../SECURITY.md).
- [English-only style policy](./ENGLISH_STYLE_GUIDE.md), [quality gates](./QUALITY_AND_SECURITY_GATES.md), [risk register](./RISK_REGISTER.md).
- [Community scenario files: template, limits and safety](./COMMUNITY_SCENARIOS.md).
- [Continuous integration and exact local commands](./CI.md).
- [v1 release audit](./RELEASE_AUDIT_v1.md) · [Release notes 1.0.0](./RELEASE_NOTES_v1.0.0.md) · golden demo run in `examples/demo/`.
- [Support policy](./SUPPORT.md) · [Good first issues](./GOOD_FIRST_ISSUES.md) · [Maintainer release checklist](./MAINTAINER_RELEASE_CHECKLIST.md) · worked community scenario in `examples/community/`.
- [Screenshots and demo capture](./DEMO_CAPTURE.md) · [Labels](./LABELS.md) · [Versioning and breaking changes](./VERSIONING.md).
- Root: [LICENSE](../LICENSE) (MIT), [CONTRIBUTING.md](../CONTRIBUTING.md), [CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md), [SECURITY.md](../SECURITY.md); issue and pull request templates in `.github/`.
- [Known limitations with severity](./KNOWN_LIMITATIONS.md) and the [v1.0 release candidate checklist](./RELEASE_CANDIDATE.md).
- [Performance baseline, budgets and the worker decision](./PERFORMANCE.md).
- [Offline use: service worker, cache versioning, update prompt and storage fallbacks](./OFFLINE.md).
- [English copy reference: terms, money and price formats, messages, checks](./COPY_REFERENCE.md).
- [Daily challenge: derivation, versioning, time zones, clock and offline limits, recovery](./DAILY_CHALLENGE.md).
- [Open-source launch strategy](./COMMUNITY_AND_OPEN_SOURCE.md) and [upgrade notes](./PROJECT_UPGRADE_NOTES.md).

## Tasks by phase

| Phase | Task count | Release |
|---|---:|---|
| 0 | 7 | v1 |
| 1 | 10 | v1 |
| 2 | 8 | v1 |
| 3 | 7 | v1 |
| 4 | 8 | v1 |
| 5 | 7 | v1 |
| 6 | 7 | v1 |
| 7 | 6 | v1 |
| 8 | 8 | v1 |
| 9 | 6 | v1 |
| 10 | 6 | optional post-v1 RFC |
| 11 | 8 | optional post-v1 RFC |
| 12 | 7 | optional post-v1 RFC |

## Machine-readable and reusable artifacts
- `docs/tasks/index.json`: task graph and release scope; 95 atomic Markdown specs in `docs/tasks/`.
- `.claude/skills/`: local skills for executing, verifying and handing off tasks, content authoring and release reviews.
- `specs/schemas/`: versioned JSON schemas for scenario, lesson, question and run manifest.
- `examples/`: validated samples and hand-calculated accounting/FIFO golden cases.
- `scripts/check_plan.py`: task/links/language plan validator.
- `scripts/verify_examples.py`: schema and independent example math validator.
- `scripts/next_task.py`: dependency-eligible next task selector.

## What is not present
There is no implemented `src/` directory, compiled market engine, completed lesson pack, app tests, deployed link, real screenshot or established user base in this planning package.
