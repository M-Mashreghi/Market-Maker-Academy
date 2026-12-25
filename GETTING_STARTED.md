# Getting Started — Market Maker Academy (Advanced English Edition)

This repository is a **planning and implementation blueprint** for Claude Code, inspired by the reference project's architecture / phases / atomic tasks / runbook approach. The game it describes is now implemented in `src/`; this guide covers continuing the build with Claude Code.

## Start a new implementation
1. Extract the archive into a new Git repository; open its root in Claude Code.
2. Read `README.md`, `CLAUDE.md` and `docs/START_HERE.md`.
3. Run `python scripts/check_plan.py` to check task graph and documents.
4. Give Claude Code the contents of `docs/AUTO_BUILD_PROMPT.md`, or ask it to run the workflow described in `.claude/skills/execute-task/SKILL.md`.
5. Implement the earliest eligible task, beginning with `TASK-0.1`. Record **actual** commands, results and blockers in task logs and `docs/HANDOFF.md`.
6. Continue with `docs/CONTINUE_PROMPT.md` in future sessions.

## What is included?
- 100% English specifications, strict development rules, full architecture, release gates and dependency-aware task catalog.
- Versioned example content and contract fixtures for implementing lessons, questions and scenarios.
- Reusable Claude Code project skills with explicit read / change / verify / handoff protocols.

## Product principles
No account, no paid API, no real-money orders, no broker connection, no hidden remote telemetry. Games run in the browser and can be hosted on a static site. **Never represent a local score as a globally verified competition result.**

## Useful commands
```bash
python scripts/check_plan.py
python scripts/next_task.py
python scripts/verify_examples.py
```

The game is built: see [README.md](README.md) to play or run it, [CONTRIBUTING.md](CONTRIBUTING.md) to contribute, and `docs/TASKS.md` for the verified status of every task. Use `npm ci`, then `npm run verify` (typecheck, lint, test, build) and `npm run test:e2e`. See [docs/setup/LOCAL_DEVELOPMENT.md](docs/setup/LOCAL_DEVELOPMENT.md).
