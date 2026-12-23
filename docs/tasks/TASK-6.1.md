# TASK-6.1 — Event log serialization and replay controls

| Field | Value |
|---|---|
| **ID** | `TASK-6.1` |
| **Phase** | 6 — Replay, analytics and explainability |
| **Status** | `[x]` Verified *(see authoritative status in [TASKS.md](../TASKS.md))* |
| **Priority** | P1 v1 |
| **Dependencies** | [TASK-1.9](./TASK-1.9.md), [TASK-2.7](./TASK-2.7.md) |
| **Rules** | [CLAUDE.md](../../CLAUDE.md) · [RULES.md](../RULES.md) |
| **Parent plan** | [PROJECT_PHASES_AND_TASKS.md](../PROJECT_PHASES_AND_TASKS.md) |
| **Expected area** | `src/features/ and src/shared/` |

## 1. User value and intent

Enable trustworthy playback of earlier decisions.

**Task boundary:** Executable product task — implementation only after dependencies and current scope confirmed. Do not refactor unrelated modules, skip required dependencies or substitute a fake visual for real engine behavior.

## 2. Pre-flight and interfaces

- Confirm `all prerequisites are verified in docs/TASKS.md`.
- Inspect existing code, docs, task files and tests before editing. If assumptions conflict with real code, record a blocker or propose an ADR rather than silently deviating.
- Treat the public product contract in [PRODUCT.md](../PRODUCT.md), [ARCHITECTURE.md](../ARCHITECTURE.md) and [DATA_CONTRACTS.md](../DATA_CONTRACTS.md) as required context.
- Write down any new public data fields, feature flags, configuration changes or UI route changes in the relevant spec.

## 3. Concrete subtasks (complete each)

- [x] **6.1.1** — Store versioned seed, scenario config, actions and engine version.
- [x] **6.1.2** — Implement deterministic re-simulation and optional snapshot checkpoints.
- [x] **6.1.3** — Build timeline scrub, jump-to-fill and playback-speed controls.
- [x] **6.1.4** — Verify stable serialization independent of runtime memory state.

## 4. Deliverables

- Focused implementation, documentation, or versioned design artifact matching all subtasks above.
- Appropriate fixture/example accessible to another developer or user (for code tasks, runnable/tests; for docs tasks, examples and validation).
- Task-specific tests covering at least normal behavior and one invalid/edge behavior (for purely documentation tasks, run plan validation and link check).
- Updated parent spec, task ledger and continuity handoff where this task changes established contracts.

## 5. Acceptance criteria — **NOT optional**

- [x] Run replay matches original final equity and fills.
- [x] Malformed event logs fail safely.
- [x] No regression in relevant existing code, content or routes; changes respect deterministic/local-first architecture.
- [x] User-visible errors (where relevant) are accurate; hidden market information stays out of the player view.
- [x] New behavior has concrete test coverage and can be demonstrated from a clean local checkout.

## 6. Test plan and evidence to collect

- **Verification 1:** Run replay matches original final equity and fills.
- **Verification 2:** Malformed event logs fail safely.
- For implemented code tasks, run project scripts when available: `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, plus focused Playwright tests if UI changed.
- For all tasks, run `python scripts/check_plan.py` and verify documentation consistency.
- Include command output/exit codes in verification log. **Do not write PASS before actually executing.**

## 7. Out of scope / pitfalls

- Do not add a production API/backend or user authentication; do not request broker credentials.
- Do not claim real-world market realism, financial results, verified global rankings, or production launch.
- Never advance to another task with unmet acceptance criteria. For Phases 10–12, write an RFC only after explicit scope authorization.

## 8. Completion checkpoint and verification log

| Item | Actual execution evidence |
|---|---|
| Files changed | src/core/sim/run.ts (new `replayTimeline`, `ReplayFrame`, `ReplayTimeline`, `MAX_REPLAY_FRAMES`; additive, no change to existing runs or digests); src/features/replay/replayRecord.ts, timeline.ts, ReplayScreen.tsx (new) with replay.test.ts and ReplayScreen.test.tsx; src/test/replay-timeline.test.ts (new) and src/test/replayGolden.ts (`playGoldenCase` factored out); src/app/screens.tsx (replay route), src/features/result/ResultScreen.tsx ("Watch the replay" link), src/features/account/account.ts (`accountValue` takes only mark and portfolio), src/styles/global.css; e2e/classic-round.spec.ts; docs/DATA_CONTRACTS.md, docs/REPLAY_PROTOCOL.md. One commit on `main`, then this log. |
| Commands and exit codes | `npm run typecheck`, `npm run lint`, `npm run test` (1281 tests), `npm run build`, `npm run test:e2e` (38 tests), `python scripts/check_plan.py`, `python scripts/verify_examples.py`, `python scripts/check_governance.py`, `python -m unittest discover -s scripts/tests` (58 tests), `python scripts/reference/prng_reference.py`: all exit 0 on the final run. The first version replayed through the game adapter by virtual time. It passed unit tests but the browser test showed a real 12-round Classic run that did not reproduce (the adapter's time-based stepping can process a different number of same-time tape items than the live run), and it was slow (about 8 s). The replay now uses the engine's recorded tape cursors (`replayTimeline` in the core, the same path as `replayRun`) and projects events incrementally; the browser test passes and the screen appears at once. |
| Scenario/fixture or E2E evidence | 6.1.1: `recordOfRun` stores schema version, run and mode ids, scenario id and version, engine version, seed, the normalized action log with tape cursors, end time and tape position, and the three engine digests. 6.1.2: `replayTimeline` replays at exactly the recorded tape positions; over all 100 pinned golden cases (16 ms chunks, single items, pauses, rejections, early finishes) its result equals the live run's `RunResult` and `replayRun`, frames are in time order with one per action, the last frame equals the final portfolio, mark and fill count, and every event is public or the player's own. For every game mode (including delayed commands) a reference-policy run reproduces final equity, fill count, fills and digests. Frames every second plus every action are the checkpoints: scrubbing never re-simulates. 6.1.3: the replay screen shows a verification notice, a labelled range slider with a spoken value (time, fills), Play/Pause, Step back/forward, Previous/Next fill, 1x to 8x speed as a radio group, the account at the frame, the latest public events and a fill list that jumps to each fill; playback stops at the end; jsdom tests drive it with a fake timer, and the browser test plays 12 Classic rounds, opens the replay from the debrief, moves to the end by keyboard and finds the same cash and profit as the desk and debrief. 6.1.4: `serializeRecord` is canonical JSON: the same text for reversed key order, after a parse round trip and for a second recording of the same run. Malformed logs: JSON errors, oversize text, wrong schema version, unknown or missing fields, bad digests, negative end, gaps in seq, unknown kinds, timestamps going back, injected payload fields, nested objects and 50,001 actions are refused with the field named; 60 fuzzed records are each refused or reproduce exactly, never throw; tampered seed, digest, scenario version, engine version, mode, quantity or end time are refused by the re-simulation with a reason. |
| Security/accessibility notes | The scrubber is a native range input with a visible label and `aria-valuetext`; speeds are a labelled radio group; buttons are disabled at the ends; only the play state is in a live region, so playback does not flood screen readers; the current fill button carries `aria-current`; targets are at least 44 px high. |
| Changes to contracts or ADRs | New replay record v1 (DATA_CONTRACTS.md). New core export `replayTimeline(input, stepMs, options)`. Route `#/replay/<runId>` now works for runs finished in the current tab; persistence is TASK-6.6. |
| Remaining blockers | None. |
| Review / completion date | 2026-12-23 |

## 9. Strengthened behavior contract (Advanced English Edition)

- [ ] Pin canonical serialization/version, player command sequence and digest algorithm.
- [ ] Replay restoration rejects mismatched major version or digest instead of silent best effort.

These items are mandatory acceptance obligations, not optional suggestions.
