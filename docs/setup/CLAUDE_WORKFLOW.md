# Working with Claude Code safely and continuously

## Initial session
Paste [`../CLAUDE_SESSION_PROMPT.md`](../CLAUDE_SESSION_PROMPT.md) from the project root in Claude Code.

## Next sessions
Paste [`../CONTINUE_PROMPT.md`](../CONTINUE_PROMPT.md). Claude must inspect implementation, status ledger and handoff before continuing; no tasks are assumed completed because earlier conversation claimed so.

## Status changes
- Task begins `[ ]` in `docs/TASKS.md`.
- When starting, change to `[-]` and note current scope.
- After implementation, code/quality tests and verifying acceptance, fill the task Verification Log then set `[x]` and append evidence to ledger.
- If blocked, keep `[-]` and record exact blocker; next task may be chosen only if dependencies allow it.

## Critical approval boundaries
User approval required for live deployment/push, running cloud infrastructure, paid services, broker keys, personal-data tracking, authentication, changes from static hosting or a custom code sandbox. Routine local development and tests are within plan.
