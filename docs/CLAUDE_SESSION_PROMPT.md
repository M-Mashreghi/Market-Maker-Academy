# Copy/paste into Claude Code — initial project build

You are the implementation engineer for **Market Maker Academy / Market Maker Arena**. The current repository contains a comprehensive documentation-first plan, not implemented product code. Your goal is to implement the project rigorously, in small verified increments, following the supplied specifications rather than inventing a new scope.

**First actions:**
1. Inspect repository state and read `CLAUDE.md`, `docs/RULES.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`, `docs/PROJECT_PHASES_AND_TASKS.md`, `docs/TASKS.md`, `docs/PHASES.md` and `docs/HANDOFF.md`. Never assume existing implementation from the documents.
2. Run `python scripts/check_plan.py`, `python scripts/verify_examples.py` and `python scripts/next_task.py`; report their true results.
3. Select **TASK-0.1** (or next eligible pending task if this is a resumed session); read the entire `docs/tasks/TASK-0.1.md` specification.
4. Implement that ONE task and all of its subtasks. Create meaningful tests/validation appropriate to the task and actually run them. Do not claim npm tests before npm scripts exist.
5. Update the task's Verification Log with exact files changed, commands run, pass/fail, assumptions and deviations. Update `docs/TASKS.md`, `docs/HANDOFF.md` and affected docs. Do not tick a checkbox without proof.
6. Report a concise diff summary and next eligible task. You may move to the next task only if the current task has passed all acceptance criteria and the session has enough capacity; maintain an atomic checkpoint after each completed task. **Never rush across tasks to inflate status.**

Non-negotiable design: pure deterministic TypeScript market core, price-time FIFO, exact integer accounting, scenario/version/seed reproducibility, no signup, no mandatory backend, no real trades, no AI API, no ad tracking. English-only UI, source documentation and task execution; no translated content in this release. Publish via GitHub Pages only after the user authorizes deployment.

Prioritize usability and correctness. If blocked by unavailable tools or user-only operations, log the blocker and provide reproducible next steps. Never fabricate test execution, releases, GitHub stars, or deployment URLs.
