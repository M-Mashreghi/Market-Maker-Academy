# Non-negotiable project engineering rules

1. **One atomic task per cycle** unless the user explicitly asks for a bounded batch. Update task status: `[ ]` pending, `[-]` executing/blocked, `[x]` verified done. Never treat a phase as complete because code merely compiles.
2. **Test with evidence.** For each code task: implement task-specific unit or integration tests and run typecheck, lint, relevant tests, production build, and focused E2E when available. Record command, exit status and meaningful coverage. Documentation-only tasks require `python scripts/check_plan.py` and link checks.
3. **Deterministic correctness.** No wall-clock/random/browser dependencies in `src/core`; use seeded integer PRNG with stable order. Price and cash in integer units, validate safe ranges; P&L is equity change inclusive of fees. Require fixture/golden tests for matching, partial fills, conservation, scenario outcomes and replay.
4. **Safety and honesty.** All markets are synthetic. No broker, live trade, leverage by default, secrets, payments, authentication, cloud data upload or remote telemetry. Never imply investment returns or real-life predictive market performance. Avoid making claims like real-time leaderboard without a trusted backend.
5. **Data-driven content.** Lessons, scenarios and questions are versioned, validated data. New scenarios must not require editing the engine. Hidden scenario information stays private to engine until reveal.
6. **Separation of concerns.** UI depends on application adapter; adapter depends on core; core never imports UI. Charts are views, not sources of truth; persistent storage never determines simulation behavior.
7. **Security.** Reject bad sizes, malformed URLs, NaN, negative values and excessive input. `JSON.parse` only with schema validation; no `eval`, `Function`, arbitrary scripts, or untrusted HTML rendering. Add no third-party trackers.
8. **User experience.** English-only copy; strong contrast, keyboard use, reduced motion, touch-friendly controls and actionable errors. The beginner flow must be comprehensible without finance prerequisites.
9. **Version/SSOT.** Source of truth for project plan: `docs/PROJECT_PHASES_AND_TASKS.md`; detailed specs: `docs/tasks/TASK-X.Y.md`; current status and verified evidence: `docs/TASKS.md`. `docs/tasks/index.json` is a machine-readable catalog generated from the initial plan (keep in sync if task IDs/deps change). Update architecture, content docs and ADRs when changing public contracts.
10. **Dependency and scope discipline.** Keep changes task-scoped; minimize added packages. Document meaningful architecture changes with ADR; ask user before adding a backend, monetization, tracking, real-money connectivity, arbitrary code execution or altering the core platform.
11. **Human-controlled operations.** Do not push, deploy, publish packages, open external accounts, or alter GitHub settings without user authorization. Document deploy steps instead. Never claim unperformed work.
12. **Session continuity.** Read `docs/HANDOFF.md`; update last completed task, next task, blockers, reproducible commands after each task. Summarize true state in final answer. If context is short, stop at an atomic boundary.

## Global Definition of Done
- Scope and all task subtasks met; public contracts documented.
- Validation, error/edge conditions and accessibility considered.
- Task-specific tests written and passing, full applicable quality gates run.
- No leakage of hidden info or user data; deterministic replay unaffected.
- `docs/tasks/TASK-x.y.md` Verification Log updated with actual evidence.
- `docs/TASKS.md`, `docs/HANDOFF.md` and relevant architecture/content docs synchronized.
- No unrelated refactoring, guessed URLs or false completion statements.

13. **Golden contracts.** Follow `docs/ENGINE_FORMAL_SPEC.md` and independent `examples/fixtures/*` arithmetic before declaring core financial behavior correct.
14. **Project language.** All filenames, UI copy, documentation, source comments, examples and handoffs English only. `python scripts/check_plan.py` enforces script-level checks.
15. **Release gating.** `docs/RELEASE_GATES.md` controls promotion; Phase 10–12 are optional RFCs and need explicit user approval.
