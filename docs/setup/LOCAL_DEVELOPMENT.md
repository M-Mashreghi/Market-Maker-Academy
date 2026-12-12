# Local setup (target workflow after Phase 0)

Requirements: Node LTS version pinned in app tooling; a modern browser; Python 3 for optional plan checker. This package currently has **no npm project**, because the application bootstrap is TASK-0.2.

Once scaffolded:
```bash
npm ci
npm run dev
npm run typecheck
npm run lint
npm run test
npm run build
npx playwright test
```

Before any app implementation, verify documentation:
```bash
python scripts/check_plan.py
```

If a command fails due to missing implementation, do not mark related task done. Follow `CLAUDE.md` and the task file's Verification Log.
