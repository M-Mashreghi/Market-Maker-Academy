# Developer and maintainer runbook

## Startup (after Phase 0 implementation)
```bash
npm ci
npm run dev
npm run typecheck
npm run lint
npm run test
npm run build
npx playwright test
python scripts/check_plan.py
python scripts/verify_examples.py
python scripts/next_task.py
```
**At present this ZIP is documentation only, so `npm` scripts don't exist yet.**

## Source-of-truth / session handoff
- `CLAUDE.md`: standing mandatory agent instructions.
- `docs/PROJECT_PHASES_AND_TASKS.md`: original plan and dependencies.
- `docs/tasks/TASK-X.Y.md`: task-specific actionable scope and Verification Log.
- `docs/TASKS.md`: authoritative completion ledger; every task begins `[ ]`.
- `docs/HANDOFF.md`: last session summary; do not replace actual code inspection with trust in this file.

## Reproduce a bug
1. Save scenario id/version, engine version, seed and normalized player action log.
2. Re-simulate in a unit test and compare ordered event hash and portfolio ledger.
3. If different, log first divergence in event sequence and active book snapshot.
4. Add a regression fixture before fixing.

## Restore broken local data
Offer export before reset. If schema migration fails, keep a readable error, offer safe reset, and never quietly destroy unrelated browser storage. User data is local; server restoration is not available.

## Investigate score disputes
Re-run with identical versions and seed; inspect eligibility, inventory, fees, realized/unrealized and benchmark assumptions. Explain that shared scores are local/unverified, not server-authoritative.

## Common errors
- **UI and engine P&L differ:** trace integer ledger and event order; never patch charts to hide issue.
- **Replay differs:** check version/seed/action order, accidental Math.random, time-dependent code or unstable sort.
- **Blank production site:** Vite base path (`MMA_BASE_PATH`, default `./`) or hash routing (`src/app/router.ts`).
- **Stale PWA:** service-worker cache version and update flow.
- **Browser storage denied:** fallback to in-memory session and tell user that persistence is off.
- **Story says trade filled without crossing order:** inspect model; fills require actual matching execution.

## Release operator checklist
1. Docs checker and full test suite green.
2. Core property/golden fixtures green, English-only core journeys tested.
3. Offline after first load, privacy/reset tested.
4. Deploy and smoke test only with owner authorization.
5. Create release notes and tag only after signoff; never invent release URL.
