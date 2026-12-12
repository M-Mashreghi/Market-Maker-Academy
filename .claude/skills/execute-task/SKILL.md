---
name: execute-task
description: Complete the next approved dependency-ready atomic task with tests and handoff.
---

# Execute Task

1. Read CLAUDE.md, docs/RULES.md, docs/TASKS.md, docs/HANDOFF.md and current target specification.
2. Run `python scripts/check_plan.py`, `python scripts/verify_examples.py` and `python scripts/next_task.py`.
3. Select earliest dependency-ready v1 task unless a user-approved task is named. Reject post-v1 RFC implementation without explicit approval.
4. Scope a small patch; write or update tests; implement real behavior.
5. Run exact verification commands and record exit statuses; update task log, status and handoff only on proven completion.
6. Report changed paths, tests, risks, next task. Never push or deploy.
