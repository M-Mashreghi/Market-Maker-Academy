## What this changes

<!-- One or two sentences. Link the issue it closes, if any: "Closes #123". -->

## How it was checked

<!-- Paste the commands you ran and their results. Only list commands you actually ran. -->

- [ ] `python scripts/check_plan.py` and `python scripts/verify_examples.py`
- [ ] `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`
- [ ] `npm run test:e2e` (if the UI or routes changed)

## Checklist

- [ ] Tests cover the new behavior and at least one invalid or edge case.
- [ ] `src/core` stays pure and deterministic; golden replay values changed only on purpose (explained above).
- [ ] No hidden market information reaches the player before the debrief.
- [ ] No server, tracking, account, real money or claim of guaranteed profit was added.
- [ ] UI text, docs and comments are English; new controls have names and work with a keyboard.
- [ ] Docs updated where behavior or a file format changed; breaking changes follow docs/VERSIONING.md.
