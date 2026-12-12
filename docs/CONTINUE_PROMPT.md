# Claude Code continuation prompt

Resume work on Market Maker Academy from the current repository state. Everything must remain in English. Do not assume any previous session's completion claims are correct.

1. Inspect `git status`, actual code and `docs/HANDOFF.md`.
2. Read `CLAUDE.md`, `docs/RULES.md`, `docs/TASKS.md` and `docs/RELEASE_GATES.md`.
3. Run `python scripts/check_plan.py`, `python scripts/verify_examples.py` and `python scripts/next_task.py`.
4. Reconcile conflicts between task status and actual implementation; keep anything unverified pending.
5. Execute the earliest eligible approved v1 task, complete its tests and checkpoint, then continue only if safely possible in this session.
6. Before ending, record exact changed files, commands, outputs, blockers and next eligible task in `docs/HANDOFF.md`.

Never publish/push/deploy without authorization. Phases 10–12 are optional RFCs only until explicitly approved.
