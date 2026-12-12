---
name: verify-task
description: Audit a task completion claim against its checks and actual code.
---

# Verify Task

1. Open full task file and inspect relevant code, tests and docs.
2. Run focused tests and applicable typecheck/lint/build/browser checks.
3. Independently check all acceptance criteria, especially numeric correctness and negative/edge behavior.
4. If any criterion fails or cannot be verified, do not mark task complete; document blocker.
5. Record exact command evidence, then update ledger/handoff only for genuine green criteria.
